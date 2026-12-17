export type UserRole = 'admin' | 'student';

export type MembershipStatus =
  | 'active'
  | 'inactive'
  | 'pending'
  | 'waitlisted'
  | 'suspended';

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'waitlisted'
  | 'cancelled';

export type RequestType = 'new_service' | 'stop_change';

export type BillStatus = 'paid' | 'partially_paid' | 'unpaid' | 'overdue';

export type PaymentMode = 'cash' | 'upi' | 'bank_transfer' | 'other';

export type PaymentStatus = 'completed' | 'reversed';

export type FeeClaimStatus = 'waiting' | 'confirmed' | 'rejected';

export type NotificationType =
  | 'request_approved'
  | 'request_rejected'
  | 'request_waitlisted'
  | 'stop_changed'
  | 'bill_generated'
  | 'payment_recorded'
  | 'payment_overdue'
  | 'payment_reminder'
  | 'fee_changed'
  | 'general';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  studentId?: string;
}

export interface VanSettings {
  id: string;
  vanName: string;
  vehicleNumber: string;
  totalCapacity: number;
  waitingListEnabled: boolean;
  defaultDueDay: number;
  reminderDaysBeforeDue: number;
  ownerName: string;
  ownerPhone: string;
  ownerWhatsapp: string;
  ownerEmail: string;
  ownerUpiId: string;
  updatedAt: string;
}

export interface PickupStop {
  id: string;
  name: string;
  landmark: string;
  pickupTime: string;
  sequenceOrder: number;
  monthlyFee: number;
  maxCapacity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StopPriceHistory {
  id: string;
  stopId: string;
  stopName: string;
  oldFee: number;
  newFee: number;
  effectiveMonth: string; // YYYY-MM
  changedBy: string;
  reason: string;
  createdAt: string;
}

export interface Student {
  id: string;
  userId?: string;
  fullName: string;
  registerNumber: string;
  department: string;
  academicYear: string;
  studentMobile: string;
  parentMobile: string;
  email: string;
  pickupStopId: string | null;
  monthlyFee: number;
  joiningDate: string; // YYYY-MM-DD
  stopEffectiveDate?: string; // YYYY-MM-DD
  membershipStatus: MembershipStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TransportationRequest {
  id: string;
  studentId: string;
  studentName: string;
  registerNumber: string;
  department: string;
  academicYear: string;
  studentMobile: string;
  parentMobile: string;
  requestType: RequestType;
  requestedStopId: string;
  requestedStopName: string;
  requestedMonthlyFee: number;
  notes: string;
  status: RequestStatus;
  rejectionReason?: string;
  approvedStopId?: string;
  approvedStopName?: string;
  approvedMonthlyFee?: number;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyBill {
  id: string;
  studentId: string;
  billingMonth: string; // YYYY-MM
  stopIdSnapshot: string | null;
  stopNameSnapshot: string;
  originalFee: number;
  discount: number;
  additionalCharges: number;
  carryForwardAmount: number;
  totalPayable: number;
  amountPaid: number;
  remainingBalance: number;
  dueDate: string; // YYYY-MM-DD
  status: BillStatus;
  notes?: string;
  generatedAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  idempotencyKey: string;
  studentId: string;
  billId: string;
  billingMonth: string; // YYYY-MM
  amount: number;
  paymentMode: PaymentMode;
  upiReference?: string;
  paymentDate: string; // YYYY-MM-DD
  paymentTime?: string; // HH:MM AM/PM
  remarks: string;
  status: PaymentStatus;
  recordedBy: string;
  createdAt: string;
}

export interface PaymentAdjustment {
  id: string;
  paymentId?: string;
  billId: string;
  studentId: string;
  adjustmentType: 'reversal' | 'discount' | 'extra_charge' | 'overpayment_credit';
  amount: number;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface FeePaymentClaim {
  id: string;
  studentId: string;
  studentName: string;
  registerNumber: string;
  billId: string;
  billingMonth: string;
  claimedAmount: number;
  paymentMode: PaymentMode;
  upiReference: string;
  notes: string;
  status: FeeClaimStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientRole: UserRole | 'all';
  recipientStudentId?: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface AdminDashboardMetrics {
  totalRegisteredStudents: number;
  activeStudents: number;
  unpaidStudentsCount: number;
  waitingFeeClaimsCount: number;
  pendingRequests: number;
  waitlistedRequests: number;
  totalCapacity: number;
  occupiedSeats: number;
  availableSeats: number;
  currentMonthCollection: number;
  currentMonthExpected: number;
  totalOutstandingAmount: number;
  overduePaymentsCount: number;
  overdueAmount: number;
  recentStudents: Student[];
  recentPayments: (Payment & { studentName: string; registerNumber: string })[];
  monthlyRevenueSeries: { month: string; label: string; collected: number; billed: number }[];
  stopDistribution: { stopId: string; stopName: string; count: number; capacity: number; fee: number }[];
}
