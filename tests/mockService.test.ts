import assert from 'node:assert/strict';
import test from 'node:test';
import { MockDataService, ServiceError } from '../src/services/MockDataService';
import {
  buildExcelWorkbookXml,
  buildMonthlyBusBillHtml,
  buildPaymentReceiptHtml,
  buildReportTableHtml,
  escapeHtml,
} from '../src/utils/htmlTemplates';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  formatPaymentMode,
  getCurrentBillingMonth,
  getCurrentTimeDisplay,
  getNextBillingMonth,
  sanitizeCsvCell,
} from '../src/utils/formatters';
import { matchesDepartmentQuery } from '../src/utils/departments';
import { isValidEmail, isValidMobile } from '../src/utils/validators';

function makeService() {
  return new MockDataService(undefined, 0);
}

test('1. Admin login with username/password succeeds and rejects student credentials', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  assert.equal(admin.role, 'admin');

  await assert.rejects(
    () => svc.loginAdmin('aarav@student.demo', 'Student@123'),
    (err: unknown) => err instanceof ServiceError && err.code === 'ROLE_MISMATCH'
  );
});

test('2. Student registration creates student + prevents duplicate email or reg number', async () => {
  const svc = makeService();
  const created = await svc.registerStudent({
    fullName: 'Meera Lakshmi',
    registerNumber: '25CSE099',
    department: 'CSE',
    academicYear: 'I Year',
    studentMobile: '9876501234',
    parentMobile: '9876505678',
    email: 'meera@student.demo',
    password: 'Password123',
  });
  assert.equal(created.role, 'student');
  assert.ok(created.studentId);

  await assert.rejects(
    () =>
      svc.registerStudent({
        fullName: 'Duplicate',
        registerNumber: '25CSE099',
        department: 'CSE',
        academicYear: 'I Year',
        studentMobile: '9876501235',
        parentMobile: '9876505679',
        email: 'other@student.demo',
        password: 'Password123',
      }),
    (err: unknown) => err instanceof ServiceError && err.code === 'DUPLICATE'
  );
});

test('3. Student mobile login checks database & rejects unregistered numbers', async () => {
  const svc = makeService();
  const stu = await svc.loginStudentByMobile('9842211002');
  assert.equal(stu.role, 'student');
  assert.equal(stu.studentId, 'stu-2');

  await assert.rejects(
    () => svc.loginStudentByMobile('9000000000'),
    (err: unknown) =>
      err instanceof ServiceError &&
      err.code === 'ACCESS_DENIED' &&
      err.message.includes('Access Denied')
  );

  // Newly registered student can immediately log in using their mobile number
  await svc.registerStudent({
    fullName: 'Karthika Devi',
    registerNumber: '25IT088',
    department: 'IT',
    academicYear: 'I Year',
    studentMobile: '9876511122',
    parentMobile: '9876511133',
    email: 'karthika@student.demo',
    password: 'Password123',
  });
  const loggedNew = await svc.loginStudentByMobile('9876511122');
  assert.equal(loggedNew.fullName, 'Karthika Devi');

  await svc.requestPasswordReset('admin', 'admin');
  await assert.rejects(() => svc.requestPasswordReset('unknown', 'admin'));
});

test('4. Student request submission, duplicate pending guard & cancellation', async () => {
  const svc = makeService();
  const aarav = await svc.loginStudentByMobile('9842211001');

  const req = await svc.submitTransportationRequest(
    {
      studentId: aarav.studentId!,
      requestType: 'stop_change',
      requestedStopId: 'stop-2',
      notes: 'Changing stop next month',
    },
    aarav
  );
  assert.equal(req.status, 'pending');

  // Cannot submit second active pending request
  await assert.rejects(
    () =>
      svc.submitTransportationRequest(
        {
          studentId: aarav.studentId!,
          requestType: 'stop_change',
          requestedStopId: 'stop-3',
          notes: 'Duplicate',
        },
        aarav
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'DUPLICATE'
  );

  const cancelled = await svc.cancelTransportationRequest(req.id, aarav);
  assert.equal(cancelled.status, 'cancelled');
});

test('5. Admin request approval updates student membership, stop, fee, seats & notifies', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const pendingUser = await svc.registerStudent({
    fullName: 'Pending Applicant',
    department: 'CSE',
    academicYear: 'I Year',
    studentMobile: '9876543001',
    parentMobile: '9876543002',
    email: 'applicant@student.demo',
    password: 'Password123',
  });
  const pendingReq = await svc.submitTransportationRequest(
    {
      studentId: pendingUser.studentId!,
      requestType: 'new_service',
      requestedStopId: 'stop-4',
      notes: 'Need seat',
    },
    pendingUser
  );

  const currentMonth = getCurrentBillingMonth();
  const before = await svc.getAdminDashboardMetrics(currentMonth);

  const approved = await svc.approveTransportationRequest(
    {
      requestId: pendingReq.id,
      approvedStopId: 'stop-4',
      approvedMonthlyFee: 1400,
    },
    admin
  );
  assert.equal(approved.status, 'approved');

  const stu = await svc.getStudentById(pendingUser.studentId!);
  assert.equal(stu?.membershipStatus, 'active');
  assert.equal(stu?.pickupStopId, 'stop-4');
  assert.equal(stu?.monthlyFee, 1400);

  const after = await svc.getAdminDashboardMetrics(currentMonth);
  assert.equal(after.occupiedSeats, before.occupiedSeats + 1);

  const notifs = await svc.getNotifications('student', pendingUser.studentId!);
  assert.ok(notifs.some((n) => n.type === 'request_approved'));
});

test('6. Admin request rejection requires reason & notifies student', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const divya = await svc.loginStudentByMobile('9842211002');
  const stopReq = await svc.submitTransportationRequest(
    {
      studentId: divya.studentId!,
      requestType: 'stop_change',
      requestedStopId: 'stop-3',
      notes: 'Change stop',
    },
    divya
  );

  await assert.rejects(() =>
    svc.rejectTransportationRequest({ requestId: stopReq.id, rejectionReason: '  ' }, admin)
  );

  const rejected = await svc.rejectTransportationRequest(
    { requestId: stopReq.id, rejectionReason: 'Stop capacity currently full' },
    admin
  );
  assert.equal(rejected.status, 'rejected');
  const notifs = await svc.getNotifications('student', 'stu-2');
  assert.ok(notifs.some((n) => n.type === 'request_rejected'));
});

test('7. Admin manual student addition without registerNumber & duplicate check', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');

  const added = await svc.createStudent(
    {
      fullName: 'Kiran Raj',
      department: 'EEE',
      academicYear: 'III Year',
      studentMobile: '9876541111',
      parentMobile: '9876542222',
      email: 'kiran@student.demo',
      pickupStopId: 'stop-1',
      monthlyFee: 800,
      joiningDate: '2026-12-10',
      membershipStatus: 'active',
    },
    admin
  );
  assert.equal(added.fullName, 'Kiran Raj');
  assert.equal(added.registerNumber, undefined);

  await assert.rejects(
    () =>
      svc.createStudent(
        {
          fullName: 'Dup',
          department: 'EEE',
          academicYear: 'III Year',
          studentMobile: '9876541111',
          parentMobile: '9876542223',
          email: 'dup@student.demo',
          pickupStopId: 'stop-1',
          monthlyFee: 800,
          joiningDate: '2026-12-10',
          membershipStatus: 'active',
        },
        admin
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'DUPLICATE'
  );
});

test('8 & 9. Pickup stop creation, deletion protection, and price change preserving history', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');

  const newStop = await svc.createPickupStop(
    {
      name: 'Kalapatti Junction',
      landmark: 'Near Suguna Store',
      pickupTime: '08:12 AM',
      sequenceOrder: 5,
      monthlyFee: 1500,
      maxCapacity: 4,
      isActive: true,
    },
    admin
  );
  assert.equal(newStop.monthlyFee, 1500);

  // Unused stop can be deleted
  await svc.deletePickupStop(newStop.id, admin);

  // In-use stop cannot be deleted
  await assert.rejects(
    () => svc.deletePickupStop('stop-1', admin),
    (err: unknown) => err instanceof ServiceError && err.code === 'IN_USE'
  );

  // Price change on stop-1 preserves existing bills & records history
  const currentMonth = getCurrentBillingMonth();
  const billsBefore = await svc.getMonthlyBills({ billingMonth: currentMonth, studentId: 'stu-1' });
  const oldBillPayable = billsBefore[0].totalPayable;

  await svc.updatePickupStop(
    'stop-1',
    {
      name: 'Gandhipuram Bus Stand',
      landmark: 'Opposite Town Hall Gate',
      pickupTime: '07:25 AM',
      sequenceOrder: 1,
      monthlyFee: 900,
      maxCapacity: 6,
      isActive: true,
      effectiveMonth: getNextBillingMonth(currentMonth),
      priceChangeReason: 'Annual revision',
    },
    admin
  );

  const billsAfter = await svc.getMonthlyBills({ billingMonth: currentMonth, studentId: 'stu-1' });
  assert.equal(billsAfter[0].totalPayable, oldBillPayable);

  const history = await svc.getStopPriceHistory('stop-1');
  assert.equal(history[0].oldFee, 800);
  assert.equal(history[0].newFee, 900);

  const stu1Notifs = await svc.getNotifications('student', 'stu-1');
  assert.ok(stu1Notifs.some((n) => n.type === 'fee_changed'));
});

test('10. Monthly fee generation prevents duplicates and supports carry-forward', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const nextMonth = getNextBillingMonth(getCurrentBillingMonth());

  const gen1 = await svc.generateMonthlyBills(
    {
      billingMonth: nextMonth,
      dueDate: `${nextMonth}-10`,
      includeCarryForward: true,
    },
    admin
  );
  assert.equal(gen1.created, 5);
  assert.equal(gen1.skipped, 0);

  // Stu-3 had ₹1200 unpaid in current month; carry-forward should include it
  const stu3Bill = gen1.bills.find((b) => b.studentId === 'stu-3');
  assert.equal(stu3Bill?.carryForwardAmount, 1200);
  assert.equal(stu3Bill?.totalPayable, 2400);

  // Re-running generation skips duplicates
  const gen2 = await svc.generateMonthlyBills(
    {
      billingMonth: nextMonth,
      dueDate: `${nextMonth}-10`,
    },
    admin
  );
  assert.equal(gen2.created, 0);
  assert.equal(gen2.skipped, 5);
});

test('11, 12, 13, 14, 15, 16. Full-only payments, partial payment blocked, idempotency, overpayment guard, receipt & reversal', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');

  // Stu-4 has bill-curr-4 with totalPayable = 1200, paid = 0
  // Overpayment blocked by default
  await assert.rejects(
    () =>
      svc.recordManualPayment(
        {
          idempotencyKey: 'k-over',
          studentId: 'stu-4',
          billId: 'bill-curr-4',
          amount: 1500,
          paymentMode: 'cash',
          paymentDate: '2026-12-12',
          remarks: 'Overpay test',
        },
        admin
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'OVERPAYMENT_BLOCKED'
  );

  // Partial payment ₹500 is rejected when full payment is required
  await assert.rejects(
    () =>
      svc.recordManualPayment(
        {
          idempotencyKey: 'k-part-1',
          studentId: 'stu-4',
          billId: 'bill-curr-4',
          amount: 500,
          paymentMode: 'cash',
          paymentDate: '2026-12-12',
          remarks: 'Partial attempt',
        },
        admin
      ),
    (err: unknown) =>
      err instanceof ServiceError && err.message.toLowerCase().includes('partial')
  );

  // Full settlement ₹1200
  const full = await svc.recordManualPayment(
    {
      idempotencyKey: 'k-full-1',
      studentId: 'stu-4',
      billId: 'bill-curr-4',
      amount: 1200,
      paymentMode: 'upi',
      upiReference: 'UPI99887766',
      paymentDate: '2026-12-14',
      remarks: 'Full settlement',
    },
    admin
  );
  assert.equal(full.updatedBill.status, 'paid');
  assert.equal(full.updatedBill.remainingBalance, 0);
  assert.ok(full.payment.receiptNumber.startsWith('CVM-'));
  assert.ok(full.payment.paymentTime && /\d{2}:\d{2} (AM|PM)/.test(full.payment.paymentTime));
  assert.match(getCurrentTimeDisplay(), /^\d{2}:\d{2} (AM|PM)$/);

  // Idempotency returns same payment without double charging
  const dupFull = await svc.recordManualPayment(
    {
      idempotencyKey: 'k-full-1',
      studentId: 'stu-4',
      billId: 'bill-curr-4',
      amount: 1200,
      paymentMode: 'upi',
      upiReference: 'UPI99887766',
      paymentDate: '2026-12-14',
      remarks: 'Accidental double tap',
    },
    admin
  );
  assert.equal(dupFull.payment.id, full.payment.id);
  assert.equal(dupFull.updatedBill.remainingBalance, 0);

  // Reverse the ₹1200 payment — never deleted, audit log created
  const rev = await svc.reversePayment(
    { paymentId: full.payment.id, reason: 'UPI txn failed settlement' },
    admin
  );
  assert.equal(rev.reversedPayment.status, 'reversed');
  assert.equal(rev.updatedBill.remainingBalance, 1200);
  assert.equal(rev.updatedBill.status, 'unpaid');

  const logs = await svc.getAuditLogs();
  assert.ok(logs.some((l) => l.action === 'PAYMENT_REVERSED'));
});

test('17 & 18. Seat capacity enforcement and waiting-list option', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const applicant = await svc.registerStudent({
    fullName: 'Waitlist Applicant',
    department: 'ECE',
    academicYear: 'I Year',
    studentMobile: '9876543091',
    parentMobile: '9876543092',
    email: 'waitlist@student.demo',
    password: 'Password123',
  });
  const req = await svc.submitTransportationRequest(
    {
      studentId: applicant.studentId!,
      requestType: 'new_service',
      requestedStopId: 'stop-4',
      notes: 'Waitlist check',
    },
    applicant
  );

  // Set van capacity equal to current active students (5)
  await svc.updateVanSettings({ totalCapacity: 5, waitingListEnabled: true }, admin);

  // Approving 6th student without waitlist fails
  await assert.rejects(
    () =>
      svc.approveTransportationRequest(
        {
          requestId: req.id,
          approvedStopId: 'stop-4',
          approvedMonthlyFee: 1400,
          placeOnWaitlistIfFull: false,
        },
        admin
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'CAPACITY_FULL'
  );

  // Approving with waitlist puts student on waiting list
  const waitlisted = await svc.approveTransportationRequest(
    {
      requestId: req.id,
      approvedStopId: 'stop-4',
      approvedMonthlyFee: 1400,
      placeOnWaitlistIfFull: true,
    },
    admin
  );
  assert.equal(waitlisted.status, 'waitlisted');
});

test('19. Role-based security enforcement blocks student from admin operations and other students data', async () => {
  const svc = makeService();
  const student = await svc.loginStudentByMobile('9842211001');

  await assert.rejects(
    () =>
      svc.approveTransportationRequest(
        { requestId: 'req-1', approvedStopId: 'stop-4', approvedMonthlyFee: 1400 },
        student
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'FORBIDDEN'
  );

  await assert.rejects(
    () =>
      svc.createPickupStop(
        {
          name: 'Unauthorized Stop',
          landmark: '',
          pickupTime: '08:00 AM',
          sequenceOrder: 9,
          monthlyFee: 100,
          maxCapacity: 5,
          isActive: true,
        },
        student
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'FORBIDDEN'
  );

  // Student cannot edit another student's profile
  await assert.rejects(
    () =>
      svc.updateStudentPermittedProfile(
        'stu-2',
        { studentMobile: '9999999999', parentMobile: '9999999998', academicYear: 'IV Year' },
        student
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'FORBIDDEN'
  );
});

test('20. Formatters, validators, and receipt/report HTML builders work cleanly', () => {
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatMonthLabel('2026-12'), 'Dec 2026');
  assert.equal(formatDateDisplay('2026-12-16'), '16 Dec 2026');
  assert.equal(sanitizeCsvCell('a,"b"'), '"a,""b"""');
  assert.equal(isValidEmail('test@college.edu'), true);
  assert.equal(isValidMobile('9876543210'), true);
  assert.equal(isValidMobile('12345'), false);

  const html = buildReportTableHtml('Test <Report>', 'Sub & Title', ['Col1'], [['<script>alert(1)</script>']]);
  assert.ok(html.includes('PHASE 1 DEMO REPORT'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.equal(escapeHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');

  const xls = buildExcelWorkbookXml('Collection Report', ['Student', 'Amount'], [['Aarav', '₹800']]);
  assert.ok(xls.includes('<Worksheet ss:Name="Collection Report">'));
  assert.ok(xls.includes('<Data ss:Type="String">₹800</Data>'));
  const receiptHtml = buildPaymentReceiptHtml(
    {
      id: 'p1',
      receiptNumber: 'CVM-202612-0001',
      idempotencyKey: 'k1',
      studentId: 'stu-1',
      billId: 'b1',
      billingMonth: '2026-12',
      amount: 800,
      paymentMode: 'upi',
      upiReference: 'UPI123',
      paymentDate: '2026-12-05',
      remarks: 'OK',
      status: 'completed',
      recordedBy: 'Owner',
      createdAt: '2026-12-05T10:00:00Z',
    },
    undefined,
    {
      id: 'v1',
      vanName: 'Van 1',
      vehicleNumber: 'TN-37-CV-4512',
      totalCapacity: 18,
      waitingListEnabled: true,
      defaultDueDay: 10,
      reminderDaysBeforeDue: 3,
      ownerName: 'Karthik',
      ownerPhone: '9876543210',
      ownerWhatsapp: '919876543210',
      ownerEmail: 'owner@demo.com',
      ownerUpiId: 'collegevan@okicici',
      updatedAt: '2026-12-01T00:00:00Z',
    }
  );
  assert.ok(receiptHtml.includes('CVM-202612-0001'));

  const busBillHtml = buildMonthlyBusBillHtml(
    '2026-12',
    [],
    [],
    {
      id: 'v1',
      vanName: 'Van <1>',
      vehicleNumber: 'TN-37-CV-4512',
      totalCapacity: 18,
      waitingListEnabled: false,
      defaultDueDay: 10,
      reminderDaysBeforeDue: 3,
      ownerName: 'Karthik',
      ownerPhone: '9876543210',
      ownerWhatsapp: '919876543210',
      ownerEmail: 'owner@demo.com',
      ownerUpiId: 'collegevan@okicici',
      updatedAt: '2026-12-01T00:00:00Z',
    }
  );
  assert.ok(busBillHtml.includes('Monthly Bus Bill'));
  assert.ok(busBillHtml.includes('Van &lt;1&gt;'));
});

test('21. Student fee-paid confirmation requests: submit, duplicate guard, admin confirm & reject', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const rohan = await svc.loginStudentByMobile('9842211003');
  const currentMonth = getCurrentBillingMonth();

  const beforeMetrics = await svc.getAdminDashboardMetrics(currentMonth);
  assert.equal(beforeMetrics.waitingFeeClaimsCount, 2);
  assert.equal(beforeMetrics.unpaidStudentsCount, 4);

  // Rohan submits fee-paid request for bill-curr-3 (₹1200)
  const claim = await svc.submitFeePaymentClaim(
    {
      studentId: rohan.studentId!,
      billId: 'bill-curr-3',
      claimedAmount: 1200,
      paymentMode: 'upi',
      upiReference: 'GPAY77889900',
      notes: 'Paid via GPay',
    },
    rohan
  );
  assert.equal(claim.status, 'waiting');

  // Duplicate waiting claim on same bill is blocked
  await assert.rejects(
    () =>
      svc.submitFeePaymentClaim(
        {
          studentId: rohan.studentId!,
          billId: 'bill-curr-3',
          claimedAmount: 1200,
          paymentMode: 'upi',
          upiReference: 'GPAY77889901',
        },
        rohan
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'DUPLICATE'
  );

  // Student cannot confirm their own claim (automatic/self confirmation blocked)
  await assert.rejects(
    () => svc.confirmFeePaymentClaim(claim.id, rohan),
    (err: unknown) => err instanceof ServiceError && err.code === 'FORBIDDEN'
  );

  // Admin checks GPay and confirms claim -> records payment & reduces unpaid students
  const confirmed = await svc.confirmFeePaymentClaim(claim.id, admin);
  assert.equal(confirmed.claim.status, 'confirmed');
  assert.equal(confirmed.updatedBill.status, 'paid');
  assert.equal(confirmed.updatedBill.remainingBalance, 0);

  // Admin rejects claim-1 with reason -> bill stays unpaid
  const rejected = await svc.rejectFeePaymentClaim('claim-1', 'Not received in GPay', admin);
  assert.equal(rejected.status, 'rejected');

  const afterMetrics = await svc.getAdminDashboardMetrics(currentMonth);
  assert.equal(afterMetrics.unpaidStudentsCount, 3);
  assert.equal(afterMetrics.waitingFeeClaimsCount, 1);
});

test('22. Admin-only deleteStudent removes departed student while blocking non-admin deletion', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const student = await svc.loginStudentByMobile('9842211001');

  // Student cannot delete another student
  await assert.rejects(
    () => svc.deleteStudent('stu-4', student),
    (err: unknown) => err instanceof ServiceError && err.code === 'FORBIDDEN'
  );

  await svc.deleteStudent('stu-4', admin);
  const remaining = await svc.getStudents();
  assert.equal(remaining.some((s) => s.id === 'stu-4'), false);
  const removed = await svc.getStudentById('stu-4');
  assert.equal(removed, null);
});

test('23. Editing student stop updates fee from changed date while preserving earlier months', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const currentMonth = getCurrentBillingMonth();

  // stu-4 currently has stop-3 (₹1200) and unpaid currentMonth bill (discount ₹100 -> payable ₹1100)
  // Move stu-4 to stop-4 (₹1400) effective today in currentMonth
  const effectiveDate = `${currentMonth}-17`;
  const updated = await svc.updateStudent(
    'stu-4',
    {
      pickupStopId: 'stop-4',
      monthlyFee: 1400,
      stopEffectiveDate: effectiveDate,
    },
    admin
  );
  assert.equal(updated.pickupStopId, 'stop-4');
  assert.equal(updated.monthlyFee, 1400);
  assert.equal(updated.stopEffectiveDate, effectiveDate);

  // Unpaid bill in effectiveMonth reflects the new stop & fee (₹1400)
  const currBills = await svc.getMonthlyBills({ billingMonth: currentMonth, studentId: 'stu-4' });
  assert.equal(currBills[0].originalFee, 1400);
  assert.equal(currBills[0].totalPayable, 1400);
  assert.equal(currBills[0].stopNameSnapshot, 'Saravanampatti Checkpost');

  // Now move stu-2 (who already paid prevMonth in full and ₹600 on currentMonth) to stop-4 (₹1400)
  // Effective in nextMonth -> currentMonth & prevMonth bills must remain completely unchanged
  const nextMonth = getNextBillingMonth(currentMonth);
  await svc.updateStudent(
    'stu-2',
    {
      pickupStopId: 'stop-4',
      monthlyFee: 1400,
      stopEffectiveDate: `${nextMonth}-01`,
    },
    admin
  );
  const stu2Curr = await svc.getMonthlyBills({ billingMonth: currentMonth, studentId: 'stu-2' });
  assert.equal(stu2Curr[0].totalPayable, 1000);
  assert.equal(stu2Curr[0].remainingBalance, 1000);
});

test('24. Student Cash payment request requires no UPI details and marks bill paid once owner accepts', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const rohan = await svc.loginStudentByMobile('9842211003');

  const cashClaim = await svc.submitFeePaymentClaim(
    {
      studentId: rohan.studentId!,
      billId: 'bill-curr-3',
      claimedAmount: 1200,
      paymentMode: 'cash',
      upiReference: '',
      notes: 'Paid cash at stop',
    },
    rohan
  );
  assert.equal(cashClaim.status, 'waiting');
  assert.equal(cashClaim.paymentMode, 'cash');
  assert.equal(cashClaim.upiReference, '');

  const confirmed = await svc.confirmFeePaymentClaim(cashClaim.id, admin);
  assert.equal(confirmed.claim.status, 'confirmed');
  assert.equal(confirmed.payment.paymentMode, 'cash');
  assert.equal(confirmed.payment.amount, 1200);
  assert.equal(confirmed.updatedBill.status, 'paid');
  assert.equal(confirmed.updatedBill.remainingBalance, 0);
});

test('25. Cross-module data consistency: Dashboard metrics match Students, Stops, Bills & Payments on add/edit/delete', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const currentMonth = getCurrentBillingMonth();

  const initialStudents = await svc.getStudents();
  const initialBills = await svc.getMonthlyBills({ billingMonth: currentMonth });
  const initialMetrics = await svc.getAdminDashboardMetrics(currentMonth);

  // Dashboard active & total student counts match Students list exactly (all 5 active)
  assert.equal(initialStudents.length, 5);
  assert.equal(initialMetrics.activeStudents, initialStudents.length);
  assert.equal(initialMetrics.totalRegisteredStudents, initialStudents.length);
  assert.equal(initialMetrics.occupiedSeats, 5);
  assert.equal(initialMetrics.availableSeats, initialMetrics.totalCapacity - 5);
  assert.equal(initialBills.length, 5);
  assert.equal(initialMetrics.currentMonthCollection, 800);
  assert.equal(initialMetrics.currentMonthExpected, 5600);
  assert.equal(initialMetrics.totalOutstandingAmount, 4800);
  assert.equal(initialMetrics.unpaidStudentsCount, 4);

  // Adding a student creates current-month bill & keeps Dashboard + Students + Bills synced
  const added = await svc.createStudent(
    {
      fullName: 'Synced Student',
      department: 'CSE',
      academicYear: 'II Year',
      studentMobile: '9876500111',
      parentMobile: '9876500222',
      email: 'synced@student.demo',
      pickupStopId: 'stop-1',
      monthlyFee: 800,
      joiningDate: `${currentMonth}-15`,
      membershipStatus: 'active',
    },
    admin
  );
  const afterAddMetrics = await svc.getAdminDashboardMetrics(currentMonth);
  const addedBills = await svc.getMonthlyBills({ billingMonth: currentMonth, studentId: added.id });
  assert.equal(afterAddMetrics.activeStudents, 6);
  assert.equal(afterAddMetrics.occupiedSeats, 6);
  assert.equal(afterAddMetrics.unpaidStudentsCount, 5);
  assert.equal(afterAddMetrics.totalOutstandingAmount, 5600);
  assert.equal(addedBills.length, 1);
  assert.equal(addedBills[0].remainingBalance, 800);

  // Deleting that student removes uncollected bill & restores exact Dashboard counts
  await svc.deleteStudent(added.id, admin);
  const afterDelMetrics = await svc.getAdminDashboardMetrics(currentMonth);
  assert.equal(afterDelMetrics.activeStudents, 5);
  assert.equal(afterDelMetrics.unpaidStudentsCount, 4);
  assert.equal(afterDelMetrics.totalOutstandingAmount, 4800);
});

test('26. Department short/full alias filtering & custom typed payment mode', async () => {
  assert.equal(matchesDepartmentQuery('Computer Science', 'CSE'), true);
  assert.equal(matchesDepartmentQuery('CSE', 'Computer Science and Engineering'), true);
  assert.equal(matchesDepartmentQuery('Electronics & Comm.', 'ECE'), true);
  assert.equal(matchesDepartmentQuery('ECE', 'Electronics and Communication Engineering'), true);
  assert.equal(matchesDepartmentQuery('Civil', 'Civil'), true);
  assert.equal(matchesDepartmentQuery('Electrical and Electronics Enginnering', 'EEE'), true);
  assert.equal(matchesDepartmentQuery('Mechanical Engg.', 'Mech'), true);
  assert.equal(matchesDepartmentQuery('Mech', 'Mechanical Engineering'), true);
  assert.equal(matchesDepartmentQuery('Information Tech.', 'IT'), true);
  assert.equal(matchesDepartmentQuery('Bachelor of Architecture', 'IT'), false);
  assert.equal(matchesDepartmentQuery('Bio Tech', 'Bio Technology'), true);
  assert.equal(matchesDepartmentQuery('AI & Data Science', 'AIDS'), true);
  assert.equal(matchesDepartmentQuery('AIDS', 'Artificial Intelligence and Data Science'), true);
  assert.equal(matchesDepartmentQuery('BioMedical', 'biomedical'), true);
  assert.equal(matchesDepartmentQuery('MBA', 'Master of Business Administration'), true);
  assert.equal(matchesDepartmentQuery('BARCH', 'Bachelor of Architecture'), true);
  assert.equal(matchesDepartmentQuery('MCA', 'Master of Computer Application'), true);
  assert.equal(matchesDepartmentQuery('Phd', 'phd'), true);

  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const res = await svc.recordManualPayment(
    {
      idempotencyKey: 'custom-mode-1',
      studentId: 'stu-2',
      billId: 'bill-curr-2',
      amount: 1000,
      paymentMode: 'PhonePe UPI',
      paymentDate: '2026-12-21',
      paymentTime: '11:45 PM',
      remarks: 'Typed by owner',
    },
    admin
  );
  assert.equal(res.payment.paymentMode, 'PhonePe UPI');
  assert.equal(formatPaymentMode(res.payment.paymentMode), 'PhonePe UPI');

  await assert.rejects(
    () =>
      svc.recordManualPayment(
        {
          idempotencyKey: 'custom-mode-empty',
          studentId: 'stu-3',
          billId: 'bill-curr-3',
          amount: 1200,
          paymentMode: '   ',
          paymentDate: '2026-12-21',
          remarks: '',
        },
        admin
      ),
    (err: unknown) => err instanceof ServiceError
  );
});

test('27. Delete monthly bill & delete payment restore balances and record audit logs', async () => {
  const svc = makeService();
  const admin = await svc.loginAdmin('admin', 'Admin@123');
  const currentMonth = getCurrentBillingMonth();

  // Delete an existing payment -> restores linked bill to unpaid and balances recalculate
  await svc.deletePayment('pay-4', admin);
  const billsAfterPayDel = await svc.getMonthlyBills({ billingMonth: currentMonth, studentId: 'stu-1' });
  assert.equal(billsAfterPayDel[0].status, 'unpaid');
  assert.equal(billsAfterPayDel[0].amountPaid, 0);
  assert.equal(billsAfterPayDel[0].remainingBalance, 800);

  // Delete an existing bill -> removes bill cleanly
  await svc.deleteMonthlyBill('bill-curr-5', admin);
  const billsAfterBillDel = await svc.getMonthlyBills({ billingMonth: currentMonth });
  assert.equal(billsAfterBillDel.some((b) => b.id === 'bill-curr-5'), false);

  const logs = await svc.getAuditLogs();
  assert.ok(logs.some((l) => l.action === 'PAYMENT_DELETED'));
  assert.ok(logs.some((l) => l.action === 'BILL_DELETED'));
});
