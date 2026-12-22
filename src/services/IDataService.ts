import {
  AdminDashboardMetrics,
  AppNotification,
  AuditLog,
  AuthUser,
  FeeClaimStatus,
  FeePaymentClaim,
  MonthlyBill,
  Payment,
  PaymentAdjustment,
  PaymentMode,
  PickupStop,
  RequestType,
  StopPriceHistory,
  Student,
  TransportationRequest,
  VanSettings,
} from '../types/domain';

export interface RegisterStudentInput {
  fullName: string;
  registerNumber?: string;
  department: string;
  academicYear: string;
  studentMobile: string;
  parentMobile: string;
  email: string;
  password: string;
}

export interface CreateStudentInput {
  fullName: string;
  registerNumber?: string;
  department: string;
  academicYear: string;
  studentMobile: string;
  parentMobile: string;
  email: string;
  pickupStopId: string | null;
  monthlyFee: number;
  joiningDate: string;
  membershipStatus: Student['membershipStatus'];
}

export interface UpdateStudentInput {
  fullName?: string;
  registerNumber?: string;
  department?: string;
  academicYear?: string;
  studentMobile?: string;
  parentMobile?: string;
  email?: string;
  pickupStopId?: string | null;
  monthlyFee?: number;
  joiningDate?: string;
  stopEffectiveDate?: string;
  membershipStatus?: Student['membershipStatus'];
}

export interface SavePickupStopInput {
  name: string;
  landmark?: string;
  pickupTime: string;
  sequenceOrder: number;
  monthlyFee: number;
  maxCapacity?: number;
  isActive: boolean;
  effectiveMonth?: string;
  priceChangeReason?: string;
}

export interface SubmitRequestInput {
  studentId: string;
  requestType: RequestType;
  requestedStopId: string;
  notes: string;
}

export interface ApproveRequestInput {
  requestId: string;
  approvedStopId: string;
  approvedMonthlyFee: number;
  placeOnWaitlistIfFull?: boolean;
}

export interface RejectRequestInput {
  requestId: string;
  rejectionReason: string;
}

export interface GenerateBillsInput {
  billingMonth: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD
  includeCarryForward?: boolean;
}

export interface UpdateBillInput {
  billId: string;
  discount: number;
  additionalCharges: number;
  dueDate: string;
  notes?: string;
}

export interface RecordPaymentInput {
  idempotencyKey: string;
  studentId: string;
  billId: string;
  amount: number;
  paymentMode: PaymentMode;
  upiReference?: string;
  paymentDate: string; // YYYY-MM-DD
  paymentTime?: string;
  remarks: string;
  allowOverpaymentCredit?: boolean;
}

export interface ReversePaymentInput {
  paymentId: string;
  reason: string;
}

export interface SubmitFeeClaimInput {
  studentId: string;
  billId: string;
  claimedAmount: number;
  paymentMode: PaymentMode;
  upiReference: string;
  notes?: string;
}

export interface IDataService {
  // Auth (Phase 1 demo auth; Phase 2 replaces with Supabase Auth)
  loginAdmin(username: string, password: string): Promise<AuthUser>;
  loginStudentByMobile(mobile: string): Promise<AuthUser>;
  registerStudent(input: RegisterStudentInput): Promise<AuthUser>;
  requestPasswordReset(identifier: string, role: 'admin' | 'student'): Promise<void>;
  logout(): Promise<void>;

  // Settings & Capacity
  getVanSettings(): Promise<VanSettings>;
  updateVanSettings(updates: Partial<VanSettings>, actor: AuthUser): Promise<VanSettings>;

  // Dashboard
  getAdminDashboardMetrics(currentMonth: string): Promise<AdminDashboardMetrics>;

  // Pickup Stops
  getPickupStops(): Promise<PickupStop[]>;
  createPickupStop(input: SavePickupStopInput, actor: AuthUser): Promise<PickupStop>;
  updatePickupStop(stopId: string, input: SavePickupStopInput, actor: AuthUser): Promise<PickupStop>;
  deletePickupStop(stopId: string, actor: AuthUser): Promise<void>;
  getStopPriceHistory(stopId?: string): Promise<StopPriceHistory[]>;

  // Students
  getStudents(): Promise<Student[]>;
  getStudentById(studentId: string): Promise<Student | null>;
  createStudent(input: CreateStudentInput, actor: AuthUser): Promise<Student>;
  updateStudent(studentId: string, input: UpdateStudentInput, actor: AuthUser): Promise<Student>;
  deleteStudent(studentId: string, actor: AuthUser): Promise<void>;
  updateStudentPermittedProfile(
    studentId: string,
    updates: Pick<Student, 'studentMobile' | 'parentMobile' | 'academicYear'>,
    actor: AuthUser
  ): Promise<Student>;

  // Requests
  getTransportationRequests(studentId?: string): Promise<TransportationRequest[]>;
  submitTransportationRequest(input: SubmitRequestInput, actor: AuthUser): Promise<TransportationRequest>;
  cancelTransportationRequest(requestId: string, actor: AuthUser): Promise<TransportationRequest>;
  approveTransportationRequest(input: ApproveRequestInput, actor: AuthUser): Promise<TransportationRequest>;
  rejectTransportationRequest(input: RejectRequestInput, actor: AuthUser): Promise<TransportationRequest>;

  // Monthly Billing
  getMonthlyBills(filters?: { billingMonth?: string; studentId?: string }): Promise<MonthlyBill[]>;
  generateMonthlyBills(input: GenerateBillsInput, actor: AuthUser): Promise<{ created: number; skipped: number; bills: MonthlyBill[] }>;
  updateMonthlyBill(input: UpdateBillInput, actor: AuthUser): Promise<MonthlyBill>;
  deleteMonthlyBill(billId: string, actor: AuthUser): Promise<void>;
  markOverdueBills(referenceDate: string, actor: AuthUser): Promise<number>;

  // Manual Payments & Adjustments
  getPayments(filters?: { studentId?: string; billingMonth?: string }): Promise<Payment[]>;
  recordManualPayment(input: RecordPaymentInput, actor: AuthUser): Promise<{ payment: Payment; updatedBill: MonthlyBill }>;
  reversePayment(input: ReversePaymentInput, actor: AuthUser): Promise<{ reversedPayment: Payment; updatedBill: MonthlyBill }>;
  deletePayment(paymentId: string, actor: AuthUser): Promise<void>;
  getPaymentAdjustments(studentId?: string): Promise<PaymentAdjustment[]>;

  // Student Fee-Paid Confirmation Requests (Admin manually checks GPay/cash and confirms)
  getFeePaymentClaims(filters?: { status?: FeeClaimStatus; studentId?: string }): Promise<FeePaymentClaim[]>;
  submitFeePaymentClaim(input: SubmitFeeClaimInput, actor: AuthUser): Promise<FeePaymentClaim>;
  confirmFeePaymentClaim(claimId: string, actor: AuthUser): Promise<{ claim: FeePaymentClaim; payment: Payment; updatedBill: MonthlyBill }>;
  rejectFeePaymentClaim(claimId: string, reason: string, actor: AuthUser): Promise<FeePaymentClaim>;

  // Notifications & Audit
  getNotifications(role: 'admin' | 'student', studentId?: string): Promise<AppNotification[]>;
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(role: 'admin' | 'student', studentId?: string): Promise<void>;
  sendPaymentReminders(actor: AuthUser): Promise<number>;
  getAuditLogs(): Promise<AuditLog[]>;

  // Demo Snapshot / Reset (Phase 1 convenience)
  exportFullSnapshotJson(): Promise<string>;
}
