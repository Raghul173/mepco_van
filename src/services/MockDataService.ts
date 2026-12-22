import {
  AdminDashboardMetrics,
  AppNotification,
  AuditLog,
  AuthUser,
  BillStatus,
  FeeClaimStatus,
  FeePaymentClaim,
  MonthlyBill,
  Payment,
  PaymentAdjustment,
  PickupStop,
  StopPriceHistory,
  Student,
  TransportationRequest,
  VanSettings,
} from '../types/domain';
import {
  buildDueDate,
  formatMonthLabel,
  getCurrentBillingMonth,
  getCurrentTimeDisplay,
  getPreviousBillingMonth,
  getTodayIsoDate,
} from '../utils/formatters';
import {
  generateId,
  isNonNegativeAmount,
  isPositiveAmount,
  isValidBillingMonth,
  isValidEmail,
  isValidIsoDate,
  isValidMobile,
  normalizeMobile,
} from '../utils/validators';
import { createInitialDemoState, DemoDatabaseState } from './demoSeed';
import {
  ApproveRequestInput,
  CreateStudentInput,
  GenerateBillsInput,
  IDataService,
  RecordPaymentInput,
  RegisterStudentInput,
  RejectRequestInput,
  ReversePaymentInput,
  SavePickupStopInput,
  SubmitFeeClaimInput,
  SubmitRequestInput,
  UpdateBillInput,
  UpdateStudentInput,
} from './IDataService';

export class ServiceError extends Error {
  constructor(message: string, public readonly code: string = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'ServiceError';
  }
}

export class MockDataService implements IDataService {
  private state: DemoDatabaseState;
  private simulateLatencyMs: number;

  constructor(initialState?: DemoDatabaseState, simulateLatencyMs = 120) {
    this.state = initialState ?? createInitialDemoState();
    this.simulateLatencyMs = simulateLatencyMs;
  }

  private async delay(): Promise<void> {
    if (this.simulateLatencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulateLatencyMs));
    }
  }

  private assertAdmin(actor: AuthUser): void {
    if (actor.role !== 'admin') {
      throw new ServiceError('Unauthorized: Admin permission required.', 'FORBIDDEN');
    }
  }

  private assertStudentOrAdmin(actor: AuthUser, studentId: string): void {
    if (actor.role === 'admin') return;
    if (actor.role === 'student' && actor.studentId === studentId) return;
    throw new ServiceError('Unauthorized: You can only access your own records.', 'FORBIDDEN');
  }

  private addAudit(
    actor: AuthUser,
    action: string,
    entityType: string,
    entityId: string,
    details: string
  ): void {
    const log: AuditLog = {
      id: generateId('audit'),
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      details,
      createdAt: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(log);
  }

  private addNotification(
    params: Omit<AppNotification, 'id' | 'isRead' | 'createdAt'>
  ): void {
    this.state.notifications.unshift({
      ...params,
      id: generateId('notif'),
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }

  private computeBillStatus(
    totalPayable: number,
    amountPaid: number,
    _dueDate: string,
    _referenceDate = getTodayIsoDate()
  ): BillStatus {
    const remaining = Math.max(0, totalPayable - amountPaid);
    return remaining <= 0 ? 'paid' : 'unpaid';
  }

  async loginAdmin(username: string, password: string): Promise<AuthUser> {
    await this.delay();
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) {
      throw new ServiceError('Please enter admin username.');
    }
    if (!password || password.length < 6) {
      throw new ServiceError('Password must be at least 6 characters.');
    }
    const account = this.state.accounts.find(
      (a) =>
        (a.username && a.username.toLowerCase() === cleanUser) ||
        a.email.toLowerCase() === cleanUser
    );
    if (!account || account.password !== password) {
      throw new ServiceError('Invalid username or password.', 'AUTH_FAILED');
    }
    if (account.role !== 'admin') {
      throw new ServiceError(
        'Only authorized Admin credentials can sign in here.',
        'ROLE_MISMATCH'
      );
    }
    return {
      id: account.id,
      email: account.email,
      role: account.role,
      fullName: account.fullName,
      studentId: account.studentId,
    };
  }

  async loginStudentByMobile(mobile: string): Promise<AuthUser> {
    await this.delay();
    if (!isValidMobile(mobile)) {
      throw new ServiceError('Please enter a valid 10-digit mobile number.');
    }
    const cleanMobile = normalizeMobile(mobile);
    const student = this.state.students.find((s) => s.studentMobile === cleanMobile);
    if (!student) {
      throw new ServiceError(
        'Access Denied: This mobile number is not registered. Please contact the van owner.',
        'ACCESS_DENIED'
      );
    }
    return {
      id: student.userId ?? student.id,
      email: student.email,
      role: 'student',
      fullName: student.fullName,
      studentId: student.id,
    };
  }

  async registerStudent(input: RegisterStudentInput): Promise<AuthUser> {
    await this.delay();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanReg = (input.registerNumber ?? '').trim().toUpperCase();
    if (!input.fullName.trim()) throw new ServiceError('Full name is required.');
    if (!input.department.trim()) throw new ServiceError('Department is required.');
    if (!input.academicYear.trim()) throw new ServiceError('Academic year is required.');
    if (!isValidMobile(input.studentMobile)) {
      throw new ServiceError('Enter a valid 10-digit student mobile number.');
    }
    if (!isValidMobile(input.parentMobile)) {
      throw new ServiceError('Enter a valid 10-digit parent mobile number.');
    }
    if (!isValidEmail(cleanEmail)) throw new ServiceError('Enter a valid email address.');
    if (!input.password || input.password.length < 6) {
      throw new ServiceError('Password must be at least 6 characters.');
    }

    if (this.state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      throw new ServiceError('An account with this email already exists.', 'DUPLICATE');
    }
    const cleanMobile = normalizeMobile(input.studentMobile);
    if (
      this.state.students.some(
        (s) =>
          s.email.toLowerCase() === cleanEmail ||
          (cleanReg && (s.registerNumber ?? '').toUpperCase() === cleanReg) ||
          s.studentMobile === cleanMobile
      )
    ) {
      throw new ServiceError(
        'A student with this email or mobile number is already registered.',
        'DUPLICATE'
      );
    }

    const now = new Date().toISOString();
    const studentId = generateId('stu');
    const userId = generateId('usr');

    const newStudent: Student = {
      id: studentId,
      userId,
      fullName: input.fullName.trim(),
      registerNumber: cleanReg || undefined,
      department: input.department.trim(),
      academicYear: input.academicYear.trim(),
      studentMobile: normalizeMobile(input.studentMobile),
      parentMobile: normalizeMobile(input.parentMobile),
      email: cleanEmail,
      pickupStopId: null,
      monthlyFee: 0,
      joiningDate: getTodayIsoDate(),
      membershipStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const account = {
      id: userId,
      email: cleanEmail,
      password: input.password,
      role: 'student' as const,
      fullName: newStudent.fullName,
      studentId,
    };

    this.state.students.unshift(newStudent);
    this.state.accounts.push(account);

    this.addNotification({
      recipientRole: 'admin',
      type: 'general',
      title: 'New Student Registered',
      message: `${newStudent.fullName} created a student account.`,
    });

    return {
      id: userId,
      email: cleanEmail,
      role: 'student',
      fullName: newStudent.fullName,
      studentId,
    };
  }

  async requestPasswordReset(identifier: string, role: 'admin' | 'student'): Promise<void> {
    await this.delay();
    const clean = identifier.trim().toLowerCase();
    if (!clean) {
      throw new ServiceError('Please enter your username or email.');
    }
    const found = this.state.accounts.find(
      (a) =>
        a.role === role &&
        (a.email.toLowerCase() === clean ||
          (a.username && a.username.toLowerCase() === clean))
    );
    if (!found) {
      throw new ServiceError(`No ${role} account found for ${identifier.trim()}.`, 'NOT_FOUND');
    }
  }

  async logout(): Promise<void> {
    await this.delay();
  }

  async getVanSettings(): Promise<VanSettings> {
    await this.delay();
    return { ...this.state.vanSettings };
  }

  async updateVanSettings(updates: Partial<VanSettings>, actor: AuthUser): Promise<VanSettings> {
    await this.delay();
    this.assertAdmin(actor);
    if (updates.totalCapacity !== undefined) {
      const occupied = this.state.students.filter((s) => s.membershipStatus === 'active').length;
      if (updates.totalCapacity < occupied) {
        throw new ServiceError(
          `Cannot set total capacity (${updates.totalCapacity}) below currently occupied seats (${occupied}).`
        );
      }
    }
    if (updates.defaultDueDay !== undefined && (updates.defaultDueDay < 1 || updates.defaultDueDay > 28)) {
      throw new ServiceError('Default due day must be between 1 and 28.');
    }
    this.state.vanSettings = {
      ...this.state.vanSettings,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.addAudit(
      actor,
      'SETTINGS_UPDATED',
      'van_settings',
      this.state.vanSettings.id,
      `Updated van settings (Capacity: ${this.state.vanSettings.totalCapacity}).`
    );
    return { ...this.state.vanSettings };
  }

  async getAdminDashboardMetrics(currentMonth: string): Promise<AdminDashboardMetrics> {
    await this.delay();
    const students = this.state.students;
    const activeStudents = students.filter((s) => s.membershipStatus === 'active');
    const existingStudentIds = new Set(students.map((s) => s.id));
    const linkedBills = this.state.bills.filter((b) => existingStudentIds.has(b.studentId));
    const pendingRequests = this.state.requests.filter((r) => r.status === 'pending').length;
    const waitlistedRequests = this.state.requests.filter((r) => r.status === 'waitlisted').length;
    const occupiedSeats = activeStudents.length;
    const totalCapacity = this.state.vanSettings.totalCapacity;
    const availableSeats = Math.max(0, totalCapacity - occupiedSeats);

    const monthBills = linkedBills.filter((b) => b.billingMonth === currentMonth);
    const currentMonthCollection = this.state.payments
      .filter((p) => p.billingMonth === currentMonth && p.status === 'completed')
      .reduce((sum, p) => sum + p.amount, 0);
    const currentMonthExpected = monthBills.reduce((sum, b) => sum + b.totalPayable, 0);

    const totalOutstandingAmount = linkedBills.reduce(
      (sum, b) => sum + Math.max(0, b.remainingBalance),
      0
    );
    const overdueBills = linkedBills.filter((b) => b.remainingBalance > 0);
    const overdueAmount = overdueBills.reduce((sum, b) => sum + b.remainingBalance, 0);
    const unpaidStudentsCount = new Set(
      linkedBills.filter((b) => b.remainingBalance > 0).map((b) => b.studentId)
    ).size;
    const waitingFeeClaimsCount = this.state.feeClaims.filter(
      (c) => c.status === 'waiting'
    ).length;

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const recentPayments = [...this.state.payments]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map((p) => {
        const stu = studentMap.get(p.studentId);
        return {
          ...p,
          studentName: stu?.fullName ?? 'Unknown',
          registerNumber: stu?.registerNumber ?? '-',
        };
      });

    const recentStudents = [...students]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    const prev1 = getPreviousBillingMonth(currentMonth);
    const prev2 = getPreviousBillingMonth(prev1);
    const months = [prev2, prev1, currentMonth];
    const monthlyRevenueSeries = months.map((m) => {
      const mBills = this.state.bills.filter((b) => b.billingMonth === m);
      const mPays = this.state.payments.filter(
        (p) => p.billingMonth === m && p.status === 'completed'
      );
      return {
        month: m,
        label: formatMonthLabel(m).split(' ')[0],
        collected: mPays.reduce((s, p) => s + p.amount, 0),
        billed: mBills.reduce((s, b) => s + b.totalPayable, 0),
      };
    });

    const stopDistribution = [...this.state.pickupStops]
      .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
      .map((stop) => ({
        stopId: stop.id,
        stopName: stop.name,
        count: activeStudents.filter((s) => s.pickupStopId === stop.id).length,
        capacity: stop.maxCapacity,
        fee: stop.monthlyFee,
      }));

    return {
      totalRegisteredStudents: students.length,
      activeStudents: activeStudents.length,
      unpaidStudentsCount,
      waitingFeeClaimsCount,
      pendingRequests,
      waitlistedRequests,
      totalCapacity,
      occupiedSeats,
      availableSeats,
      currentMonthCollection,
      currentMonthExpected,
      totalOutstandingAmount,
      overduePaymentsCount: overdueBills.length,
      overdueAmount,
      recentStudents,
      recentPayments,
      monthlyRevenueSeries,
      stopDistribution,
    };
  }

  async getPickupStops(): Promise<PickupStop[]> {
    await this.delay();
    return [...this.state.pickupStops].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
  }

  async createPickupStop(input: SavePickupStopInput, actor: AuthUser): Promise<PickupStop> {
    await this.delay();
    this.assertAdmin(actor);
    if (!input.name.trim()) throw new ServiceError('Stop name is required.');
    if (!input.pickupTime.trim()) throw new ServiceError('Pickup time is required.');
    if (!isPositiveAmount(input.monthlyFee)) {
      throw new ServiceError('Monthly fee must be greater than zero.');
    }
    if (
      this.state.pickupStops.some(
        (s) => s.name.trim().toLowerCase() === input.name.trim().toLowerCase()
      )
    ) {
      throw new ServiceError('A pickup stop with this name already exists.', 'DUPLICATE');
    }

    const now = new Date().toISOString();
    const stop: PickupStop = {
      id: generateId('stop'),
      name: input.name.trim(),
      landmark: (input.landmark ?? '').trim(),
      pickupTime: input.pickupTime.trim(),
      sequenceOrder: Math.max(1, Math.round(input.sequenceOrder)),
      monthlyFee: Math.round(input.monthlyFee),
      maxCapacity: input.maxCapacity ? Math.round(input.maxCapacity) : 999,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now,
    };
    this.state.pickupStops.push(stop);
    this.addAudit(
      actor,
      'STOP_CREATED',
      'pickup_stops',
      stop.id,
      `Created stop ${stop.name} at ₹${stop.monthlyFee}/month.`
    );
    return { ...stop };
  }

  async updatePickupStop(
    stopId: string,
    input: SavePickupStopInput,
    actor: AuthUser
  ): Promise<PickupStop> {
    await this.delay();
    this.assertAdmin(actor);
    const idx = this.state.pickupStops.findIndex((s) => s.id === stopId);
    if (idx === -1) throw new ServiceError('Pickup stop not found.', 'NOT_FOUND');

    const existing = this.state.pickupStops[idx];
    if (!input.name.trim()) throw new ServiceError('Stop name is required.');
    if (!isPositiveAmount(input.monthlyFee)) {
      throw new ServiceError('Monthly fee must be greater than zero.');
    }

    const oldFee = existing.monthlyFee;
    const newFee = Math.round(input.monthlyFee);
    const effectiveMonth =
      input.effectiveMonth && isValidBillingMonth(input.effectiveMonth)
        ? input.effectiveMonth
        : getCurrentBillingMonth();
    const now = new Date().toISOString();

    const updated: PickupStop = {
      ...existing,
      name: input.name.trim(),
      landmark: (input.landmark ?? existing.landmark).trim(),
      pickupTime: input.pickupTime.trim(),
      sequenceOrder: Math.max(1, Math.round(input.sequenceOrder)),
      monthlyFee: newFee,
      maxCapacity: input.maxCapacity ? Math.round(input.maxCapacity) : existing.maxCapacity,
      isActive: input.isActive,
      updatedAt: now,
    };
    this.state.pickupStops[idx] = updated;

    // Keep uncollected bills' stop name snapshot in sync when a stop is renamed
    if (existing.name !== updated.name) {
      this.state.bills = this.state.bills.map((bill) =>
        bill.stopIdSnapshot === stopId && bill.amountPaid === 0
          ? { ...bill, stopNameSnapshot: updated.name, updatedAt: now }
          : bill
      );
    }

    // IMPORTANT PRICE MANAGEMENT RULE:
    // Preserve historical pricing, do NOT alter existing payment records or previously generated bills.
    // Update active students' future monthlyFee & notify affected students.
    if (oldFee !== newFee) {
      this.state.stopPriceHistory.unshift({
        id: generateId('sph'),
        stopId: updated.id,
        stopName: updated.name,
        oldFee,
        newFee,
        effectiveMonth,
        changedBy: actor.fullName,
        reason: input.priceChangeReason?.trim() || 'Stop tariff updated by Admin',
        createdAt: now,
      });

      const affectedStudents = this.state.students.filter(
        (s) => s.pickupStopId === stopId && s.membershipStatus === 'active'
      );
      affectedStudents.forEach((stu) => {
        stu.monthlyFee = newFee;
        stu.updatedAt = now;
        this.addNotification({
          recipientRole: 'student',
          recipientStudentId: stu.id,
          type: 'fee_changed',
          title: `Monthly Fee Updated — ${updated.name}`,
          message: `Stop fee changed from ₹${oldFee} to ₹${newFee} effective ${formatMonthLabel(
            effectiveMonth
          )}. Previously generated bills remain unchanged.`,
        });
      });

      this.addAudit(
        actor,
        'STOP_PRICE_CHANGED',
        'pickup_stops',
        updated.id,
        `Changed ${updated.name} fee ₹${oldFee} -> ₹${newFee} effective ${effectiveMonth}. Notified ${affectedStudents.length} students.`
      );
    } else {
      this.addAudit(
        actor,
        'STOP_UPDATED',
        'pickup_stops',
        updated.id,
        `Updated stop details for ${updated.name}.`
      );
    }

    return { ...updated };
  }

  async deletePickupStop(stopId: string, actor: AuthUser): Promise<void> {
    await this.delay();
    this.assertAdmin(actor);
    const stop = this.state.pickupStops.find((s) => s.id === stopId);
    if (!stop) throw new ServiceError('Pickup stop not found.', 'NOT_FOUND');

    const hasAssignedStudents = this.state.students.some((s) => s.pickupStopId === stopId);
    if (hasAssignedStudents) {
      throw new ServiceError(
        'Cannot delete this stop because students are currently assigned to it.',
        'IN_USE'
      );
    }
    const hasPendingRequests = this.state.requests.some(
      (r) =>
        (r.requestedStopId === stopId || r.approvedStopId === stopId) &&
        (r.status === 'pending' || r.status === 'waitlisted')
    );
    if (hasPendingRequests) {
      throw new ServiceError(
        'Cannot delete this stop because active requests reference it.',
        'IN_USE'
      );
    }

    this.state.pickupStops = this.state.pickupStops.filter((s) => s.id !== stopId);
    this.addAudit(actor, 'STOP_DELETED', 'pickup_stops', stopId, `Deleted unused stop ${stop.name}.`);
  }

  async getStopPriceHistory(stopId?: string): Promise<StopPriceHistory[]> {
    await this.delay();
    const list = stopId
      ? this.state.stopPriceHistory.filter((h) => h.stopId === stopId)
      : this.state.stopPriceHistory;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getStudents(): Promise<Student[]> {
    await this.delay();
    return [...this.state.students];
  }

  async getStudentById(studentId: string): Promise<Student | null> {
    await this.delay();
    const found = this.state.students.find((s) => s.id === studentId);
    return found ? { ...found } : null;
  }

  async createStudent(input: CreateStudentInput, actor: AuthUser): Promise<Student> {
    await this.delay();
    this.assertAdmin(actor);
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanReg = (input.registerNumber ?? '').trim().toUpperCase();
    if (!input.fullName.trim()) throw new ServiceError('Full name is required.');
    if (!input.department.trim()) throw new ServiceError('Department is required.');
    if (!isValidMobile(input.studentMobile)) {
      throw new ServiceError('Valid 10-digit student mobile number required.');
    }
    if (!isValidMobile(input.parentMobile)) {
      throw new ServiceError('Valid 10-digit parent mobile number required.');
    }
    if (!isValidEmail(cleanEmail)) throw new ServiceError('Valid email required.');
    if (!isValidIsoDate(input.joiningDate)) throw new ServiceError('Valid joining date required.');

    const cleanMobile = normalizeMobile(input.studentMobile);
    if (
      this.state.students.some(
        (s) =>
          s.email.toLowerCase() === cleanEmail ||
          (cleanReg && (s.registerNumber ?? '').toUpperCase() === cleanReg) ||
          s.studentMobile === cleanMobile
      )
    ) {
      throw new ServiceError(
        'Duplicate student: email or mobile number already exists.',
        'DUPLICATE'
      );
    }

    if (input.membershipStatus === 'active') {
      const occupied = this.state.students.filter((s) => s.membershipStatus === 'active').length;
      if (occupied >= this.state.vanSettings.totalCapacity) {
        throw new ServiceError(
          `Van capacity full (${occupied}/${this.state.vanSettings.totalCapacity}). Set status to Waitlisted or Pending.`,
          'CAPACITY_FULL'
        );
      }
      if (input.pickupStopId) {
        const stop = this.state.pickupStops.find((p) => p.id === input.pickupStopId);
        if (!stop) throw new ServiceError('Selected pickup stop does not exist.');
      }
    }

    const now = new Date().toISOString();
    const studentId = generateId('stu');
    const userId = generateId('usr');
    const student: Student = {
      id: studentId,
      userId,
      fullName: input.fullName.trim(),
      registerNumber: cleanReg || undefined,
      department: input.department.trim(),
      academicYear: input.academicYear.trim(),
      studentMobile: normalizeMobile(input.studentMobile),
      parentMobile: normalizeMobile(input.parentMobile),
      email: cleanEmail,
      pickupStopId: input.pickupStopId,
      monthlyFee: Math.max(0, Math.round(input.monthlyFee)),
      joiningDate: input.joiningDate,
      membershipStatus: input.membershipStatus,
      createdAt: now,
      updatedAt: now,
    };

    this.state.students.unshift(student);
    if (!this.state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      this.state.accounts.push({
        id: userId,
        email: cleanEmail,
        password: 'Student@123',
        role: 'student',
        fullName: student.fullName,
        studentId,
      });
    }

    // Link new active student to current month's billing cycle if bills already exist
    const currentMonth = getCurrentBillingMonth();
    const hasCurrentMonthBills = this.state.bills.some((b) => b.billingMonth === currentMonth);
    if (student.membershipStatus === 'active' && student.monthlyFee > 0 && hasCurrentMonthBills) {
      const stop = student.pickupStopId
        ? this.state.pickupStops.find((p) => p.id === student.pickupStopId)
        : undefined;
      const dueDate = buildDueDate(currentMonth, this.state.vanSettings.defaultDueDay);
      this.state.bills.unshift({
        id: generateId('bill'),
        studentId: student.id,
        billingMonth: currentMonth,
        stopIdSnapshot: student.pickupStopId,
        stopNameSnapshot: stop?.name ?? 'Assigned Stop',
        originalFee: student.monthlyFee,
        discount: 0,
        additionalCharges: 0,
        carryForwardAmount: 0,
        totalPayable: student.monthlyFee,
        amountPaid: 0,
        remainingBalance: student.monthlyFee,
        dueDate,
        status: 'unpaid',
        generatedAt: now,
        updatedAt: now,
      });
    }

    this.addAudit(
      actor,
      'STUDENT_CREATED',
      'students',
      student.id,
      `Added student ${student.fullName}.`
    );
    return { ...student };
  }

  async updateStudent(
    studentId: string,
    input: UpdateStudentInput,
    actor: AuthUser
  ): Promise<Student> {
    await this.delay();
    this.assertAdmin(actor);
    const idx = this.state.students.findIndex((s) => s.id === studentId);
    if (idx === -1) throw new ServiceError('Student not found.', 'NOT_FOUND');

    const current = this.state.students[idx];
    const nextEmail = (input.email ?? current.email).trim().toLowerCase();
    const nextReg = (input.registerNumber ?? current.registerNumber ?? '').trim().toUpperCase();

    const nextMobile = input.studentMobile
      ? normalizeMobile(input.studentMobile)
      : current.studentMobile;
    if (
      this.state.students.some(
        (s) =>
          s.id !== studentId &&
          (s.email.toLowerCase() === nextEmail ||
            (nextReg && (s.registerNumber ?? '').toUpperCase() === nextReg) ||
            s.studentMobile === nextMobile)
      )
    ) {
      throw new ServiceError(
        'Another student already uses this email or mobile number.',
        'DUPLICATE'
      );
    }

    const nextStatus = input.membershipStatus ?? current.membershipStatus;
    const nextStopId = input.pickupStopId !== undefined ? input.pickupStopId : current.pickupStopId;

    if (nextStatus === 'active' && current.membershipStatus !== 'active') {
      const occupied = this.state.students.filter((s) => s.membershipStatus === 'active').length;
      if (occupied >= this.state.vanSettings.totalCapacity) {
        throw new ServiceError('Van has reached maximum seat capacity.', 'CAPACITY_FULL');
      }
    }

    const stopChanged = nextStopId !== current.pickupStopId;
    const nextStop = nextStopId
      ? this.state.pickupStops.find((p) => p.id === nextStopId) ?? null
      : null;

    if (nextStopId && !nextStop) {
      throw new ServiceError('Selected pickup stop does not exist.');
    }

    const effectiveDate =
      input.stopEffectiveDate ?? (stopChanged ? getTodayIsoDate() : current.stopEffectiveDate);
    if (stopChanged && effectiveDate && !isValidIsoDate(effectiveDate)) {
      throw new ServiceError('Stop change effective date must be in YYYY-MM-DD format.');
    }

    const nextFee =
      input.monthlyFee !== undefined
        ? Math.max(0, Math.round(input.monthlyFee))
        : stopChanged && nextStop
        ? nextStop.monthlyFee
        : current.monthlyFee;

    const nowIso = new Date().toISOString();
    const updated: Student = {
      ...current,
      ...input,
      email: nextEmail,
      registerNumber: nextReg || undefined,
      studentMobile: input.studentMobile ? normalizeMobile(input.studentMobile) : current.studentMobile,
      parentMobile: input.parentMobile ? normalizeMobile(input.parentMobile) : current.parentMobile,
      pickupStopId: nextStopId,
      monthlyFee: nextFee,
      stopEffectiveDate: effectiveDate,
      updatedAt: nowIso,
    };
    this.state.students[idx] = updated;

    // When stop or monthly fee changes with an effective date, apply the new amount
    // to bills from the effective month onward without altering past months or existing payments.
    if ((stopChanged || nextFee !== current.monthlyFee) && effectiveDate) {
      const effectiveMonth = effectiveDate.slice(0, 7);
      this.state.bills = this.state.bills.map((bill) => {
        if (bill.studentId !== studentId || bill.billingMonth < effectiveMonth) {
          return bill;
        }
        const nextTotal = Math.max(
          0,
          nextFee + bill.carryForwardAmount - bill.discount + bill.additionalCharges
        );
        if (nextTotal < bill.amountPaid) {
          // Do not reduce an already-settled month below what was already paid
          return bill;
        }
        const nextRemaining = Math.max(0, nextTotal - bill.amountPaid);
        const nextBillStatus = this.computeBillStatus(nextTotal, bill.amountPaid, bill.dueDate);
        const changeNote = `Stop/fee updated on ${effectiveDate}: ₹${current.monthlyFee} → ₹${nextFee}`;
        return {
          ...bill,
          stopIdSnapshot: nextStopId,
          stopNameSnapshot: nextStop?.name ?? bill.stopNameSnapshot,
          originalFee: nextFee,
          totalPayable: nextTotal,
          remainingBalance: nextRemaining,
          status: nextBillStatus,
          notes: bill.notes ? `${bill.notes} | ${changeNote}` : changeNote,
          updatedAt: nowIso,
        };
      });
    }

    if (stopChanged && nextStop) {
      this.addNotification({
        recipientRole: 'student',
        recipientStudentId: updated.id,
        type: 'stop_changed',
        title: 'Pickup Stop Updated',
        message: `Your pickup stop is now ${nextStop.name} (${nextStop.pickupTime}). Monthly fee changed to ₹${updated.monthlyFee} effective ${effectiveDate ?? getTodayIsoDate()}.`,
      });
    }

    this.addAudit(
      actor,
      stopChanged ? 'STUDENT_STOP_CHANGED' : 'STUDENT_UPDATED',
      'students',
      updated.id,
      stopChanged
        ? `Changed ${updated.fullName} stop to ${nextStop?.name ?? 'Unassigned'} (₹${current.monthlyFee} → ₹${updated.monthlyFee}) effective ${effectiveDate}.`
        : `Updated student ${updated.fullName}.`
    );

    return { ...updated };
  }

  async deleteStudent(studentId: string, actor: AuthUser): Promise<void> {
    await this.delay();
    this.assertAdmin(actor);
    const idx = this.state.students.findIndex((s) => s.id === studentId);
    if (idx === -1) throw new ServiceError('Student not found.', 'NOT_FOUND');
    const target = this.state.students[idx];

    this.state.students.splice(idx, 1);
    this.state.accounts = this.state.accounts.filter((a) => a.studentId !== studentId);
    this.state.requests = this.state.requests.filter(
      (r) => !(r.studentId === studentId && (r.status === 'pending' || r.status === 'waitlisted'))
    );
    this.state.feeClaims = this.state.feeClaims.filter(
      (c) => !(c.studentId === studentId && c.status === 'waiting')
    );
    // Remove uncollected bills for the departed student while preserving historical payment records
    this.state.bills = this.state.bills.filter(
      (b) => !(b.studentId === studentId && b.amountPaid === 0)
    );

    this.addAudit(
      actor,
      'STUDENT_DELETED',
      'students',
      studentId,
      `Removed student ${target.fullName} from the van.`
    );
  }

  async updateStudentPermittedProfile(
    studentId: string,
    updates: Pick<Student, 'studentMobile' | 'parentMobile' | 'academicYear'>,
    actor: AuthUser
  ): Promise<Student> {
    await this.delay();
    this.assertStudentOrAdmin(actor, studentId);
    if (!isValidMobile(updates.studentMobile)) {
      throw new ServiceError('Valid 10-digit student mobile number is required.');
    }
    if (!isValidMobile(updates.parentMobile)) {
      throw new ServiceError('Valid 10-digit parent mobile number is required.');
    }
    const idx = this.state.students.findIndex((s) => s.id === studentId);
    if (idx === -1) throw new ServiceError('Student profile not found.', 'NOT_FOUND');

    const updated: Student = {
      ...this.state.students[idx],
      studentMobile: normalizeMobile(updates.studentMobile),
      parentMobile: normalizeMobile(updates.parentMobile),
      academicYear: updates.academicYear.trim(),
      updatedAt: new Date().toISOString(),
    };
    this.state.students[idx] = updated;
    this.addAudit(
      actor,
      'STUDENT_PROFILE_UPDATED',
      'students',
      studentId,
      `Updated mobile/academic year for ${updated.fullName}.`
    );
    return { ...updated };
  }

  async getTransportationRequests(studentId?: string): Promise<TransportationRequest[]> {
    await this.delay();
    const list = studentId
      ? this.state.requests.filter((r) => r.studentId === studentId)
      : this.state.requests;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async submitTransportationRequest(
    input: SubmitRequestInput,
    actor: AuthUser
  ): Promise<TransportationRequest> {
    await this.delay();
    this.assertStudentOrAdmin(actor, input.studentId);

    const student = this.state.students.find((s) => s.id === input.studentId);
    if (!student) throw new ServiceError('Student not found.', 'NOT_FOUND');
    const stop = this.state.pickupStops.find((p) => p.id === input.requestedStopId && p.isActive);
    if (!stop) throw new ServiceError('Selected pickup stop is invalid or inactive.');

    const hasActivePending = this.state.requests.some(
      (r) =>
        r.studentId === student.id &&
        (r.status === 'pending' || r.status === 'waitlisted')
    );
    if (hasActivePending) {
      throw new ServiceError(
        'You already have an active pending/waitlisted request. Cancel it before submitting a new one.',
        'DUPLICATE'
      );
    }

    const now = new Date().toISOString();
    const request: TransportationRequest = {
      id: generateId('req'),
      studentId: student.id,
      studentName: student.fullName,
      registerNumber: student.registerNumber,
      department: student.department,
      academicYear: student.academicYear,
      studentMobile: student.studentMobile,
      parentMobile: student.parentMobile,
      requestType: input.requestType,
      requestedStopId: stop.id,
      requestedStopName: stop.name,
      requestedMonthlyFee: stop.monthlyFee,
      notes: input.notes.trim(),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    this.state.requests.unshift(request);
    this.addNotification({
      recipientRole: 'admin',
      type: 'general',
      title: `New Van Request — ${student.fullName}`,
      message: `${student.fullName} requested ${stop.name} (₹${stop.monthlyFee}/mo).`,
    });
    this.addAudit(
      actor,
      'REQUEST_SUBMITTED',
      'transportation_requests',
      request.id,
      `Submitted ${request.requestType} request for ${stop.name}.`
    );

    return { ...request };
  }

  async cancelTransportationRequest(
    requestId: string,
    actor: AuthUser
  ): Promise<TransportationRequest> {
    await this.delay();
    const idx = this.state.requests.findIndex((r) => r.id === requestId);
    if (idx === -1) throw new ServiceError('Request not found.', 'NOT_FOUND');
    const req = this.state.requests[idx];
    this.assertStudentOrAdmin(actor, req.studentId);

    if (req.status !== 'pending' && req.status !== 'waitlisted') {
      throw new ServiceError('Only pending or waitlisted requests can be cancelled.');
    }

    const updated: TransportationRequest = {
      ...req,
      status: 'cancelled',
      updatedAt: new Date().toISOString(),
    };
    this.state.requests[idx] = updated;
    this.addAudit(
      actor,
      'REQUEST_CANCELLED',
      'transportation_requests',
      req.id,
      `Cancelled request for ${req.studentName}.`
    );
    return { ...updated };
  }

  async approveTransportationRequest(
    input: ApproveRequestInput,
    actor: AuthUser
  ): Promise<TransportationRequest> {
    await this.delay();
    this.assertAdmin(actor);
    const reqIdx = this.state.requests.findIndex((r) => r.id === input.requestId);
    if (reqIdx === -1) throw new ServiceError('Request not found.', 'NOT_FOUND');
    const req = this.state.requests[reqIdx];
    if (req.status !== 'pending' && req.status !== 'waitlisted') {
      throw new ServiceError('Only pending or waitlisted requests can be approved.');
    }

    const stuIdx = this.state.students.findIndex((s) => s.id === req.studentId);
    if (stuIdx === -1) throw new ServiceError('Associated student record not found.', 'NOT_FOUND');
    const student = this.state.students[stuIdx];

    const stop = this.state.pickupStops.find((p) => p.id === input.approvedStopId);
    if (!stop) throw new ServiceError('Selected pickup stop does not exist.');
    if (!isPositiveAmount(input.approvedMonthlyFee)) {
      throw new ServiceError('Approved monthly fee must be positive.');
    }

    const activeCount = this.state.students.filter((s) => s.membershipStatus === 'active').length;
    const isAlreadyActive = student.membershipStatus === 'active';
    const vanFull = !isAlreadyActive && activeCount >= this.state.vanSettings.totalCapacity;

    const now = new Date().toISOString();

    if (vanFull) {
      if (input.placeOnWaitlistIfFull && this.state.vanSettings.waitingListEnabled) {
        const waitlistedReq: TransportationRequest = {
          ...req,
          status: 'waitlisted',
          approvedStopId: stop.id,
          approvedStopName: stop.name,
          approvedMonthlyFee: Math.round(input.approvedMonthlyFee),
          reviewedBy: actor.fullName,
          reviewedAt: now,
          updatedAt: now,
        };
        this.state.requests[reqIdx] = waitlistedReq;
        if (!isAlreadyActive) {
          this.state.students[stuIdx] = {
            ...student,
            membershipStatus: 'waitlisted',
            updatedAt: now,
          };
        }
        this.addNotification({
          recipientRole: 'student',
          recipientStudentId: student.id,
          type: 'request_waitlisted',
          title: 'Placed on Waiting List',
          message: 'Van seats are currently full. You have been added to the waiting list.',
        });
        this.addAudit(
          actor,
          'REQUEST_WAITLISTED',
          'transportation_requests',
          req.id,
          `Waitlisted ${student.fullName} because van is full.`
        );
        return { ...waitlistedReq };
      }
      throw new ServiceError(
        `Van capacity full (${activeCount}/${this.state.vanSettings.totalCapacity}). Cannot approve without waiting list.`,
        'CAPACITY_FULL'
      );
    }

    const approvedFee = Math.round(input.approvedMonthlyFee);
    const updatedReq: TransportationRequest = {
      ...req,
      status: 'approved',
      approvedStopId: stop.id,
      approvedStopName: stop.name,
      approvedMonthlyFee: approvedFee,
      reviewedBy: actor.fullName,
      reviewedAt: now,
      updatedAt: now,
    };
    this.state.requests[reqIdx] = updatedReq;

    this.state.students[stuIdx] = {
      ...student,
      pickupStopId: stop.id,
      monthlyFee: approvedFee,
      membershipStatus: 'active',
      updatedAt: now,
    };

    this.addNotification({
      recipientRole: 'student',
      recipientStudentId: student.id,
      type: 'request_approved',
      title: 'Van Request Approved!',
      message: `Assigned to ${stop.name} (${stop.pickupTime}). Monthly fee: ₹${approvedFee}.`,
    });
    this.addAudit(
      actor,
      'REQUEST_APPROVED',
      'transportation_requests',
      req.id,
      `Approved ${student.fullName} at ${stop.name} (₹${approvedFee}/mo).`
    );

    return { ...updatedReq };
  }

  async rejectTransportationRequest(
    input: RejectRequestInput,
    actor: AuthUser
  ): Promise<TransportationRequest> {
    await this.delay();
    this.assertAdmin(actor);
    if (!input.rejectionReason.trim()) {
      throw new ServiceError('Please provide a reason for rejection.');
    }
    const reqIdx = this.state.requests.findIndex((r) => r.id === input.requestId);
    if (reqIdx === -1) throw new ServiceError('Request not found.', 'NOT_FOUND');
    const req = this.state.requests[reqIdx];
    if (req.status !== 'pending' && req.status !== 'waitlisted') {
      throw new ServiceError('Only pending or waitlisted requests can be rejected.');
    }

    const now = new Date().toISOString();
    const updated: TransportationRequest = {
      ...req,
      status: 'rejected',
      rejectionReason: input.rejectionReason.trim(),
      reviewedBy: actor.fullName,
      reviewedAt: now,
      updatedAt: now,
    };
    this.state.requests[reqIdx] = updated;

    this.addNotification({
      recipientRole: 'student',
      recipientStudentId: req.studentId,
      type: 'request_rejected',
      title: 'Van Request Rejected',
      message: `Reason: ${updated.rejectionReason}`,
    });
    this.addAudit(
      actor,
      'REQUEST_REJECTED',
      'transportation_requests',
      req.id,
      `Rejected ${req.studentName}: ${updated.rejectionReason}`
    );
    return { ...updated };
  }

  async getMonthlyBills(filters?: {
    billingMonth?: string;
    studentId?: string;
  }): Promise<MonthlyBill[]> {
    await this.delay();
    return this.state.bills
      .filter((b) => {
        if (filters?.billingMonth && b.billingMonth !== filters.billingMonth) return false;
        if (filters?.studentId && b.studentId !== filters.studentId) return false;
        return true;
      })
      .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth));
  }

  async generateMonthlyBills(
    input: GenerateBillsInput,
    actor: AuthUser
  ): Promise<{ created: number; skipped: number; bills: MonthlyBill[] }> {
    await this.delay();
    this.assertAdmin(actor);
    if (!isValidBillingMonth(input.billingMonth)) {
      throw new ServiceError('Billing month must be in YYYY-MM format.');
    }
    if (!isValidIsoDate(input.dueDate)) {
      throw new ServiceError('Valid due date (YYYY-MM-DD) is required.');
    }

    const activeStudents = this.state.students.filter(
      (s) => s.membershipStatus === 'active' && s.monthlyFee > 0
    );
    const stopMap = new Map(this.state.pickupStops.map((s) => [s.id, s]));
    const now = new Date().toISOString();
    const createdBills: MonthlyBill[] = [];
    let skipped = 0;

    for (const student of activeStudents) {
      const exists = this.state.bills.some(
        (b) => b.studentId === student.id && b.billingMonth === input.billingMonth
      );
      if (exists) {
        skipped += 1;
        continue;
      }

      // Optional carry-forward of prior unpaid balance (informational tracking or roll-up)
      const priorUnpaid = input.includeCarryForward
        ? this.state.bills
            .filter(
              (b) =>
                b.studentId === student.id &&
                b.billingMonth < input.billingMonth &&
                b.remainingBalance > 0
            )
            .reduce((sum, b) => sum + b.remainingBalance, 0)
        : 0;

      const stop = student.pickupStopId ? stopMap.get(student.pickupStopId) : undefined;
      const totalPayable = student.monthlyFee + priorUnpaid;
      const status = this.computeBillStatus(totalPayable, 0, input.dueDate);

      const bill: MonthlyBill = {
        id: generateId('bill'),
        studentId: student.id,
        billingMonth: input.billingMonth,
        stopIdSnapshot: student.pickupStopId,
        stopNameSnapshot: stop?.name ?? 'Assigned Stop',
        originalFee: student.monthlyFee,
        discount: 0,
        additionalCharges: 0,
        carryForwardAmount: priorUnpaid,
        totalPayable,
        amountPaid: 0,
        remainingBalance: totalPayable,
        dueDate: input.dueDate,
        status,
        generatedAt: now,
        updatedAt: now,
      };
      this.state.bills.unshift(bill);
      createdBills.push(bill);

      this.addNotification({
        recipientRole: 'student',
        recipientStudentId: student.id,
        type: 'bill_generated',
        title: `${formatMonthLabel(input.billingMonth)} Bill Generated`,
        message: `Your monthly van fee of ₹${totalPayable} is due by ${input.dueDate}.`,
      });
    }

    this.addAudit(
      actor,
      'BILL_GENERATION',
      'monthly_bills',
      input.billingMonth,
      `Generated ${createdBills.length} bills for ${input.billingMonth} (${skipped} skipped as existing).`
    );

    return {
      created: createdBills.length,
      skipped,
      bills: createdBills,
    };
  }

  async updateMonthlyBill(input: UpdateBillInput, actor: AuthUser): Promise<MonthlyBill> {
    await this.delay();
    this.assertAdmin(actor);
    const idx = this.state.bills.findIndex((b) => b.id === input.billId);
    if (idx === -1) throw new ServiceError('Monthly bill not found.', 'NOT_FOUND');
    if (!isNonNegativeAmount(input.discount)) {
      throw new ServiceError('Discount cannot be negative.');
    }
    if (!isNonNegativeAmount(input.additionalCharges)) {
      throw new ServiceError('Additional charges cannot be negative.');
    }
    if (!isValidIsoDate(input.dueDate)) {
      throw new ServiceError('Valid due date is required.');
    }

    const bill = this.state.bills[idx];
    const totalPayable = Math.max(
      0,
      bill.originalFee + bill.carryForwardAmount - Math.round(input.discount) + Math.round(input.additionalCharges)
    );
    if (totalPayable < bill.amountPaid) {
      throw new ServiceError(
        `Total payable (₹${totalPayable}) cannot be less than amount already paid (₹${bill.amountPaid}).`
      );
    }

    const remainingBalance = Math.max(0, totalPayable - bill.amountPaid);
    const status = this.computeBillStatus(totalPayable, bill.amountPaid, input.dueDate);
    const updated: MonthlyBill = {
      ...bill,
      discount: Math.round(input.discount),
      additionalCharges: Math.round(input.additionalCharges),
      totalPayable,
      remainingBalance,
      dueDate: input.dueDate,
      status,
      notes: input.notes?.trim(),
      updatedAt: new Date().toISOString(),
    };
    this.state.bills[idx] = updated;

    this.addAudit(
      actor,
      'BILL_ADJUSTED',
      'monthly_bills',
      bill.id,
      `Updated bill ${bill.billingMonth}: Discount ₹${updated.discount}, Extra ₹${updated.additionalCharges}, Payable ₹${updated.totalPayable}.`
    );
    return { ...updated };
  }

  async markOverdueBills(_referenceDate: string, actor: AuthUser): Promise<number> {
    await this.delay();
    this.assertAdmin(actor);
    return 0;
  }

  async getPayments(filters?: { studentId?: string; billingMonth?: string }): Promise<Payment[]> {
    await this.delay();
    return this.state.payments
      .filter((p) => {
        if (filters?.studentId && p.studentId !== filters.studentId) return false;
        if (filters?.billingMonth && p.billingMonth !== filters.billingMonth) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async recordManualPayment(
    input: RecordPaymentInput,
    actor: AuthUser
  ): Promise<{ payment: Payment; updatedBill: MonthlyBill }> {
    await this.delay();
    this.assertAdmin(actor);

    // Idempotency check to prevent accidental double submission
    const duplicate = this.state.payments.find(
      (p) => p.idempotencyKey === input.idempotencyKey && p.status === 'completed'
    );
    if (duplicate) {
      const existingBill = this.state.bills.find((b) => b.id === duplicate.billId)!;
      return { payment: { ...duplicate }, updatedBill: { ...existingBill } };
    }

    if (!isPositiveAmount(input.amount)) {
      throw new ServiceError('Payment amount must be greater than ₹0.');
    }
    if (!input.paymentMode || !input.paymentMode.trim()) {
      throw new ServiceError('Please enter the mode of payment.');
    }
    if (!isValidIsoDate(input.paymentDate)) {
      throw new ServiceError('Valid payment date is required.');
    }

    const billIdx = this.state.bills.findIndex((b) => b.id === input.billId);
    if (billIdx === -1) throw new ServiceError('Billing record not found.', 'NOT_FOUND');
    const bill = this.state.bills[billIdx];
    if (bill.studentId !== input.studentId) {
      throw new ServiceError('Selected bill does not belong to the chosen student.');
    }

    const amount = Math.round(input.amount);
    if (bill.remainingBalance <= 0) {
      throw new ServiceError('This bill is already paid in full.');
    }
    if (amount < bill.remainingBalance) {
      throw new ServiceError(
        `Partial payments are not supported. Full bill amount (₹${bill.remainingBalance}) is required.`
      );
    }
    if (amount > bill.remainingBalance && !input.allowOverpaymentCredit) {
      throw new ServiceError(
        `Amount (₹${amount}) exceeds remaining balance (₹${bill.remainingBalance}). Overpayment is blocked unless explicitly recorded as an adjustment credit.`,
        'OVERPAYMENT_BLOCKED'
      );
    }

    const student = this.state.students.find((s) => s.id === input.studentId);
    const now = new Date().toISOString();
    this.state.receiptSeq += 1;
    const seqStr = String(this.state.receiptSeq).padStart(4, '0');
    const receiptNumber = `CVM-${bill.billingMonth.replace('-', '')}-${seqStr}`;

    const payment: Payment = {
      id: generateId('pay'),
      receiptNumber,
      idempotencyKey: input.idempotencyKey,
      studentId: input.studentId,
      billId: bill.id,
      billingMonth: bill.billingMonth,
      amount,
      paymentMode: input.paymentMode.trim(),
      upiReference: input.upiReference?.trim() || undefined,
      paymentDate: input.paymentDate,
      paymentTime: input.paymentTime ?? getCurrentTimeDisplay(),
      remarks: input.remarks.trim(),
      status: 'completed',
      recordedBy: actor.fullName,
      createdAt: now,
    };

    const nextPaid = bill.amountPaid + amount;
    const nextRemaining = Math.max(0, bill.totalPayable - nextPaid);
    const nextStatus = this.computeBillStatus(bill.totalPayable, nextPaid, bill.dueDate);

    const updatedBill: MonthlyBill = {
      ...bill,
      amountPaid: nextPaid,
      remainingBalance: nextRemaining,
      status: nextStatus,
      updatedAt: now,
    };

    this.state.payments.unshift(payment);
    this.state.bills[billIdx] = updatedBill;

    if (amount > bill.remainingBalance && input.allowOverpaymentCredit) {
      this.state.adjustments.unshift({
        id: generateId('adj'),
        paymentId: payment.id,
        billId: bill.id,
        studentId: bill.studentId,
        adjustmentType: 'overpayment_credit',
        amount: amount - bill.remainingBalance,
        reason: 'Explicit overpayment credit adjustment',
        createdBy: actor.fullName,
        createdAt: now,
      });
    }

    this.addNotification({
      recipientRole: 'student',
      recipientStudentId: bill.studentId,
      type: 'payment_recorded',
      title: `Payment Received — ₹${amount}`,
      message: `Receipt ${receiptNumber} (${payment.paymentMode.toUpperCase()}) for ${formatMonthLabel(
        bill.billingMonth
      )}. Remaining balance: ₹${nextRemaining}.`,
    });

    this.addAudit(
      actor,
      'PAYMENT_RECORDED',
      'payments',
      payment.id,
      `Recorded ₹${amount} (${payment.paymentMode}) for ${student?.fullName ?? bill.studentId}, Receipt ${receiptNumber}.`
    );

    return { payment: { ...payment }, updatedBill: { ...updatedBill } };
  }

  async reversePayment(
    input: ReversePaymentInput,
    actor: AuthUser
  ): Promise<{ reversedPayment: Payment; updatedBill: MonthlyBill }> {
    await this.delay();
    this.assertAdmin(actor);
    if (!input.reason.trim()) {
      throw new ServiceError('Reversal reason is mandatory for audit compliance.');
    }

    const payIdx = this.state.payments.findIndex((p) => p.id === input.paymentId);
    if (payIdx === -1) throw new ServiceError('Payment record not found.', 'NOT_FOUND');
    const payment = this.state.payments[payIdx];
    if (payment.status === 'reversed') {
      throw new ServiceError('This payment has already been reversed.');
    }

    const billIdx = this.state.bills.findIndex((b) => b.id === payment.billId);
    if (billIdx === -1) throw new ServiceError('Associated bill not found.', 'NOT_FOUND');
    const bill = this.state.bills[billIdx];

    const now = new Date().toISOString();
    const reversedPayment: Payment = {
      ...payment,
      status: 'reversed',
      remarks: `${payment.remarks ? `${payment.remarks} | ` : ''}REVERSED: ${input.reason.trim()}`,
    };
    this.state.payments[payIdx] = reversedPayment;

    const nextPaid = Math.max(0, bill.amountPaid - payment.amount);
    const nextRemaining = Math.max(0, bill.totalPayable - nextPaid);
    const nextStatus = this.computeBillStatus(bill.totalPayable, nextPaid, bill.dueDate);

    const updatedBill: MonthlyBill = {
      ...bill,
      amountPaid: nextPaid,
      remainingBalance: nextRemaining,
      status: nextStatus,
      updatedAt: now,
    };
    this.state.bills[billIdx] = updatedBill;

    this.state.adjustments.unshift({
      id: generateId('adj'),
      paymentId: payment.id,
      billId: bill.id,
      studentId: bill.studentId,
      adjustmentType: 'reversal',
      amount: payment.amount,
      reason: input.reason.trim(),
      createdBy: actor.fullName,
      createdAt: now,
    });

    this.addAudit(
      actor,
      'PAYMENT_REVERSED',
      'payments',
      payment.id,
      `Reversed receipt ${payment.receiptNumber} (₹${payment.amount}). Reason: ${input.reason.trim()}`
    );

    return { reversedPayment: { ...reversedPayment }, updatedBill: { ...updatedBill } };
  }

  async deleteMonthlyBill(billId: string, actor: AuthUser): Promise<void> {
    await this.delay();
    this.assertAdmin(actor);
    const bill = this.state.bills.find((b) => b.id === billId);
    if (!bill) throw new ServiceError('Monthly bill not found.', 'NOT_FOUND');

    const student = this.state.students.find((s) => s.id === bill.studentId);
    this.state.bills = this.state.bills.filter((b) => b.id !== billId);
    this.state.payments = this.state.payments.filter((p) => p.billId !== billId);
    this.state.adjustments = this.state.adjustments.filter((a) => a.billId !== billId);

    this.addAudit(
      actor,
      'BILL_DELETED',
      'monthly_bills',
      billId,
      `Deleted ${bill.billingMonth} bill (₹${bill.totalPayable}) for ${student?.fullName ?? bill.studentId}.`
    );
  }

  async deletePayment(paymentId: string, actor: AuthUser): Promise<void> {
    await this.delay();
    this.assertAdmin(actor);
    const payment = this.state.payments.find((p) => p.id === paymentId);
    if (!payment) throw new ServiceError('Payment record not found.', 'NOT_FOUND');

    if (payment.status === 'completed') {
      const billIdx = this.state.bills.findIndex((b) => b.id === payment.billId);
      if (billIdx !== -1) {
        const bill = this.state.bills[billIdx];
        const nextPaid = Math.max(0, bill.amountPaid - payment.amount);
        const nextRemaining = Math.max(0, bill.totalPayable - nextPaid);
        const nextStatus = this.computeBillStatus(bill.totalPayable, nextPaid, bill.dueDate);
        this.state.bills[billIdx] = {
          ...bill,
          amountPaid: nextPaid,
          remainingBalance: nextRemaining,
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        };
      }
    }

    this.state.payments = this.state.payments.filter((p) => p.id !== paymentId);
    this.state.adjustments = this.state.adjustments.filter((a) => a.paymentId !== paymentId);

    this.addAudit(
      actor,
      'PAYMENT_DELETED',
      'payments',
      paymentId,
      `Deleted payment receipt ${payment.receiptNumber} (₹${payment.amount}).`
    );
  }

  async getPaymentAdjustments(studentId?: string): Promise<PaymentAdjustment[]> {
    await this.delay();
    const list = studentId
      ? this.state.adjustments.filter((a) => a.studentId === studentId)
      : this.state.adjustments;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getFeePaymentClaims(filters?: {
    status?: FeeClaimStatus;
    studentId?: string;
  }): Promise<FeePaymentClaim[]> {
    await this.delay();
    return this.state.feeClaims
      .filter((c) => {
        if (filters?.status && c.status !== filters.status) return false;
        if (filters?.studentId && c.studentId !== filters.studentId) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async submitFeePaymentClaim(
    input: SubmitFeeClaimInput,
    actor: AuthUser
  ): Promise<FeePaymentClaim> {
    await this.delay();
    this.assertStudentOrAdmin(actor, input.studentId);

    const student = this.state.students.find((s) => s.id === input.studentId);
    if (!student) throw new ServiceError('Student record not found.', 'NOT_FOUND');

    const bill = this.state.bills.find((b) => b.id === input.billId);
    if (!bill || bill.studentId !== student.id) {
      throw new ServiceError('Monthly bill not found for this student.', 'NOT_FOUND');
    }
    if (bill.remainingBalance <= 0) {
      throw new ServiceError('This bill is already fully paid.');
    }
    if (!isPositiveAmount(input.claimedAmount)) {
      throw new ServiceError('Paid amount must be greater than ₹0.');
    }
    if (Math.round(input.claimedAmount) !== bill.remainingBalance) {
      throw new ServiceError(
        `Partial payments are not supported. Full bill amount (₹${bill.remainingBalance}) is required.`
      );
    }
    if (input.paymentMode === 'upi' && !input.upiReference.trim()) {
      throw new ServiceError('Please enter your UPI / GPay transaction ID or reference.');
    }

    const alreadyWaiting = this.state.feeClaims.some(
      (c) => c.billId === bill.id && c.status === 'waiting'
    );
    if (alreadyWaiting) {
      throw new ServiceError(
        'A payment confirmation request for this bill is already waiting for owner verification.',
        'DUPLICATE'
      );
    }

    const claim: FeePaymentClaim = {
      id: generateId('claim'),
      studentId: student.id,
      studentName: student.fullName,
      registerNumber: student.registerNumber,
      billId: bill.id,
      billingMonth: bill.billingMonth,
      claimedAmount: Math.round(input.claimedAmount),
      paymentMode: input.paymentMode.trim(),
      upiReference: input.upiReference.trim(),
      notes: input.notes?.trim() ?? '',
      status: 'waiting',
      createdAt: new Date().toISOString(),
    };

    this.state.feeClaims.unshift(claim);
    this.addNotification({
      recipientRole: 'admin',
      type: 'general',
      title: `Fee Paid Request — ${student.fullName}`,
      message: `${student.fullName} submitted ₹${claim.claimedAmount} (${
        claim.paymentMode === 'cash' ? 'CASH' : 'GPay / UPI'
      }${claim.upiReference ? ` • Ref ${claim.upiReference}` : ''}). ${
        claim.paymentMode === 'cash'
          ? 'Verify cash payment and confirm.'
          : 'Verify in GPay and confirm.'
      }`,
    });
    this.addAudit(
      actor,
      'FEE_CLAIM_SUBMITTED',
      'fee_payment_claims',
      claim.id,
      `${student.fullName} submitted fee-paid request of ₹${claim.claimedAmount} for ${bill.billingMonth}.`
    );

    return { ...claim };
  }

  async confirmFeePaymentClaim(
    claimId: string,
    actor: AuthUser
  ): Promise<{ claim: FeePaymentClaim; payment: Payment; updatedBill: MonthlyBill }> {
    await this.delay();
    this.assertAdmin(actor);
    const idx = this.state.feeClaims.findIndex((c) => c.id === claimId);
    if (idx === -1) throw new ServiceError('Fee payment claim not found.', 'NOT_FOUND');
    const claim = this.state.feeClaims[idx];
    if (claim.status !== 'waiting') {
      throw new ServiceError('This fee confirmation request has already been reviewed.');
    }

    const { payment, updatedBill } = await this.recordManualPayment(
      {
        idempotencyKey: `claim-${claim.id}`,
        studentId: claim.studentId,
        billId: claim.billId,
        amount: claim.claimedAmount,
        paymentMode: claim.paymentMode,
        upiReference: claim.upiReference || undefined,
        paymentDate: getTodayIsoDate(),
        remarks: claim.notes
          ? `Verified GPay/Manual Claim: ${claim.notes}`
          : 'Verified by owner from fee-paid request',
      },
      actor
    );

    const updatedClaim: FeePaymentClaim = {
      ...claim,
      status: 'confirmed',
      reviewedBy: actor.fullName,
      reviewedAt: new Date().toISOString(),
    };
    this.state.feeClaims[idx] = updatedClaim;

    this.addAudit(
      actor,
      'FEE_CLAIM_CONFIRMED',
      'fee_payment_claims',
      claim.id,
      `Owner verified & confirmed ₹${claim.claimedAmount} from ${claim.studentName} (${payment.receiptNumber}).`
    );

    return { claim: { ...updatedClaim }, payment, updatedBill };
  }

  async rejectFeePaymentClaim(
    claimId: string,
    reason: string,
    actor: AuthUser
  ): Promise<FeePaymentClaim> {
    await this.delay();
    this.assertAdmin(actor);
    if (!reason.trim()) {
      throw new ServiceError('Please enter a reason (e.g. Amount not received in GPay).');
    }
    const idx = this.state.feeClaims.findIndex((c) => c.id === claimId);
    if (idx === -1) throw new ServiceError('Fee payment claim not found.', 'NOT_FOUND');
    const claim = this.state.feeClaims[idx];
    if (claim.status !== 'waiting') {
      throw new ServiceError('This fee confirmation request has already been reviewed.');
    }

    const updatedClaim: FeePaymentClaim = {
      ...claim,
      status: 'rejected',
      rejectionReason: reason.trim(),
      reviewedBy: actor.fullName,
      reviewedAt: new Date().toISOString(),
    };
    this.state.feeClaims[idx] = updatedClaim;

    this.addNotification({
      recipientRole: 'student',
      recipientStudentId: claim.studentId,
      type: 'general',
      title: 'Fee Confirmation Not Verified',
      message: `Your ₹${claim.claimedAmount} payment request for ${formatMonthLabel(
        claim.billingMonth
      )} was not confirmed: ${updatedClaim.rejectionReason}`,
    });
    this.addAudit(
      actor,
      'FEE_CLAIM_REJECTED',
      'fee_payment_claims',
      claim.id,
      `Rejected fee-paid claim from ${claim.studentName}: ${updatedClaim.rejectionReason}`
    );

    return { ...updatedClaim };
  }

  async getNotifications(role: 'admin' | 'student', studentId?: string): Promise<AppNotification[]> {
    await this.delay();
    return this.state.notifications
      .filter((n) => {
        if (n.recipientRole === 'all') return true;
        if (role === 'admin') return n.recipientRole === 'admin';
        return n.recipientRole === 'student' && n.recipientStudentId === studentId;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    await this.delay();
    const found = this.state.notifications.find((n) => n.id === notificationId);
    if (found) found.isRead = true;
  }

  async markAllNotificationsRead(role: 'admin' | 'student', studentId?: string): Promise<void> {
    await this.delay();
    this.state.notifications.forEach((n) => {
      if (role === 'admin' && n.recipientRole === 'admin') {
        n.isRead = true;
      } else if (
        role === 'student' &&
        n.recipientRole === 'student' &&
        n.recipientStudentId === studentId
      ) {
        n.isRead = true;
      }
    });
  }

  async sendPaymentReminders(actor: AuthUser): Promise<number> {
    await this.delay();
    this.assertAdmin(actor);
    const pendingBills = this.state.bills.filter((b) => b.remainingBalance > 0);
    let sent = 0;
    for (const bill of pendingBills) {
      this.addNotification({
        recipientRole: 'student',
        recipientStudentId: bill.studentId,
        type: 'payment_reminder',
        title: `Fee Payment Reminder (${formatMonthLabel(bill.billingMonth)})`,
        message: `Pending fee balance ₹${bill.remainingBalance}. Pay Cash/UPI to ${this.state.vanSettings.ownerName}.`,
      });
      sent += 1;
    }
    this.addAudit(
      actor,
      'REMINDERS_SENT',
      'notifications',
      'batch',
      `Sent ${sent} payment reminder notifications.`
    );
    return sent;
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    await this.delay();
    return [...this.state.auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async exportFullSnapshotJson(): Promise<string> {
    await this.delay();
    return JSON.stringify(
      {
        mode: 'PHASE_1_DEMO_MEMORY_SNAPSHOT',
        exportedAt: new Date().toISOString(),
        vanSettings: this.state.vanSettings,
        pickupStops: this.state.pickupStops,
        stopPriceHistory: this.state.stopPriceHistory,
        students: this.state.students,
        requests: this.state.requests,
        bills: this.state.bills,
        payments: this.state.payments,
        adjustments: this.state.adjustments,
        auditLogs: this.state.auditLogs,
      },
      null,
      2
    );
  }
}
