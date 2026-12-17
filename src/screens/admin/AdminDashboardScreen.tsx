import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Armchair,
  Bell,
  Check,
  Clock,
  IndianRupee,
  TrendingUp,
  UserX,
  Users,
  X,
} from 'lucide-react-native';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  AppButton,
  AppCard,
  AppModal,
  ErrorBanner,
  FormField,
  LoadingSkeleton,
  StatusBadge,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import {
  FeePaymentClaim,
  MonthlyBill,
  Payment,
  PaymentMode,
  Student,
} from '../../types/domain';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  getCurrentBillingMonth,
  getTodayIsoDate,
} from '../../utils/formatters';
import { generateId } from '../../utils/validators';
import { radius, spacing } from '../../theme/theme';

interface UnpaidRow {
  student: Student;
  bill: MonthlyBill;
}

export function AdminDashboardScreen({ navigation }: { navigation: any }) {
  const { colors } = useTheme();
  const { user, vanSettings, unreadNotifications, refreshVersion, notifyDataChanged } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const {
    data,
    loading,
    refreshing,
    error,
    reload: load,
  } = useAsyncData(async () => {
    const svc = getDataService();
    const [metrics, students, bills, claims] = await Promise.all([
      svc.getAdminDashboardMetrics(currentMonth),
      svc.getStudents(),
      svc.getMonthlyBills(),
      svc.getFeePaymentClaims({ status: 'waiting' }),
    ]);
    return { metrics, students, bills, claims };
  }, [currentMonth, refreshVersion]);

  const metrics = data?.metrics ?? null;
  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const bills = useMemo(() => data?.bills ?? [], [data?.bills]);
  const waitingClaims = useMemo(() => data?.claims ?? [], [data?.claims]);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const unpaidRows = useMemo<UnpaidRow[]>(() => {
    return bills
      .filter((b) => b.remainingBalance > 0)
      .map((b) => ({
        bill: b,
        student: studentMap.get(b.studentId),
      }))
      .filter((row): row is UnpaidRow => Boolean(row.student));
  }, [bills, studentMap]);

  // Waiting Fee Paid Claims Review Modal (owner checks GPay & confirms/rejects)
  const [claimsOpen, setClaimsOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<FeePaymentClaim | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);

  // Record a Payment Modal (lists unpaid students -> pick one -> record manual payment)
  const [recordOpen, setRecordOpen] = useState(false);
  const [selectedUnpaid, setSelectedUnpaid] = useState<UnpaidRow | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('upi');
  const [payUpiRef, setPayUpiRef] = useState('');
  const [payDate, setPayDate] = useState(getTodayIsoDate());
  const [payRemarks, setPayRemarks] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateId('idem'));
  const [payError, setPayError] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);

  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);

  const openRecordPaymentModal = () => {
    setSelectedUnpaid(null);
    setPayError(null);
    setPayDate(getTodayIsoDate());
    setPayMode('upi');
    setPayUpiRef('');
    setPayRemarks('');
    setIdempotencyKey(generateId('idem'));
    setRecordOpen(true);
  };

  const handleChooseUnpaidStudent = (row: UnpaidRow) => {
    setSelectedUnpaid(row);
    setPayAmount(String(row.bill.remainingBalance));
    setPayError(null);
  };

  const handleSaveManualPayment = async () => {
    if (!user || !selectedUnpaid || payBusy) return;
    setPayBusy(true);
    setPayError(null);
    try {
      const res = await getDataService().recordManualPayment(
        {
          idempotencyKey,
          studentId: selectedUnpaid.student.id,
          billId: selectedUnpaid.bill.id,
          amount: Number(payAmount),
          paymentMode: payMode,
          upiReference:
            payMode === 'upi' || payMode === 'bank_transfer' ? payUpiRef : undefined,
          paymentDate: payDate,
          remarks: payRemarks,
        },
        user
      );
      setRecordOpen(false);
      setSelectedUnpaid(null);
      setReceiptPayment(res.payment);
      setBannerMsg(
        `Recorded ${formatINR(res.payment.amount)} for ${selectedUnpaid.student.fullName} (${res.payment.receiptNumber}).`
      );
      notifyDataChanged();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleConfirmClaim = async (claim: FeePaymentClaim) => {
    if (!user || claimBusy) return;
    setClaimBusy(true);
    setClaimError(null);
    try {
      const res = await getDataService().confirmFeePaymentClaim(claim.id, user);
      setClaimsOpen(false);
      setReceiptPayment(res.payment);
      setBannerMsg(
        `Confirmed ${formatINR(res.payment.amount)} paid by ${claim.studentName} (${res.payment.receiptNumber}).`
      );
      notifyDataChanged();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not confirm payment.');
    } finally {
      setClaimBusy(false);
    }
  };

  const handleRejectClaim = async () => {
    if (!user || !rejectTarget || claimBusy) return;
    setClaimBusy(true);
    setClaimError(null);
    try {
      await getDataService().rejectFeePaymentClaim(rejectTarget.id, rejectReason, user);
      setRejectTarget(null);
      setRejectReason('');
      setBannerMsg(`Marked ${rejectTarget.studentName}'s payment claim as not received.`);
      notifyDataChanged();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not reject claim.');
    } finally {
      setClaimBusy(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
        }
      >
        {/* Top Header: Van Name Only */}
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {vanSettings?.vanName ?? 'College Van'}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('More', { screen: 'Notifications' })}
            style={[
              styles.bellBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Bell size={20} color={colors.primary} />
            {unreadNotifications > 0 ? (
              <View style={[styles.bellBadge, { backgroundColor: colors.danger }]}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {bannerMsg ? <SuccessBanner message={bannerMsg} /> : null}

        {loading && !metrics ? (
          <LoadingSkeleton />
        ) : metrics ? (
          <>
            {/* 6 KPI Boxes */}
            <View style={styles.kpiGrid}>
              <KpiCard
                label="Total Students in Van"
                value={String(metrics.activeStudents)}
                sub={`${metrics.totalRegisteredStudents} registered`}
                icon={<Users size={18} color={colors.secondary} />}
                onPress={() => navigation.navigate('Students')}
              />
              <KpiCard
                label="Not Paid Fees"
                value={String(metrics.unpaidStudentsCount)}
                sub="Students pending"
                icon={<UserX size={18} color={colors.danger} />}
                tone={metrics.unpaidStudentsCount > 0 ? 'danger' : 'neutral'}
                onPress={openRecordPaymentModal}
              />
              <KpiCard
                label="Collected This Month"
                value={formatINR(metrics.currentMonthCollection)}
                sub={formatMonthLabel(currentMonth)}
                icon={<IndianRupee size={18} color={colors.success} />}
                tone="success"
                onPress={() => navigation.navigate('Payments')}
              />
              <KpiCard
                label="Outstanding Amount"
                value={formatINR(metrics.totalOutstandingAmount)}
                sub="Pending balance"
                icon={<TrendingUp size={18} color={colors.warning} />}
                tone={metrics.totalOutstandingAmount > 0 ? 'warning' : 'neutral'}
                onPress={() => navigation.navigate('Payments')}
              />
              <KpiCard
                label="Waiting Fee Paid Req."
                value={String(metrics.waitingFeeClaimsCount)}
                sub="Tap to verify GPay"
                icon={<Clock size={18} color={colors.secondary} />}
                tone={metrics.waitingFeeClaimsCount > 0 ? 'warning' : 'neutral'}
                onPress={() => {
                  setClaimError(null);
                  setRejectTarget(null);
                  setClaimsOpen(true);
                }}
              />
              <KpiCard
                label="Available Seats"
                value={String(metrics.availableSeats)}
                sub={`${metrics.occupiedSeats}/${metrics.totalCapacity} occupied`}
                icon={<Armchair size={18} color={colors.accent} />}
              />
            </View>

            {/* Record a Payment Button */}
            <AppButton
              title="Record a Payment"
              variant="primary"
              style={{ marginTop: spacing.xl }}
              icon={<IndianRupee size={18} color={colors.white} />}
              onPress={openRecordPaymentModal}
            />
          </>
        ) : null}
      </ScrollView>

      {/* Modal 1: Record a Payment (Pick Unpaid Student -> Enter Payment Details) */}
      <AppModal
        visible={recordOpen}
        title={selectedUnpaid ? 'Confirm Manual Payment' : 'Select Unpaid Student'}
        onClose={() => {
          setRecordOpen(false);
          setSelectedUnpaid(null);
        }}
      >
        {payError ? <ErrorBanner message={payError} /> : null}
        {!selectedUnpaid ? (
          unpaidRows.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>
              All students have paid their fees!
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                Choose a student who has not paid the fee to record their manual payment:
              </Text>
              {unpaidRows.map((row) => (
                <TouchableOpacity
                  key={row.bill.id}
                  onPress={() => handleChooseUnpaidStudent(row)}
                  style={[
                    styles.selectRow,
                    { backgroundColor: colors.cardAlt, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                      {row.student.fullName}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                      {row.student.registerNumber} • {formatMonthLabel(row.bill.billingMonth)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 15 }}>
                      {formatINR(row.bill.remainingBalance)}
                    </Text>
                    <StatusBadge
                      label={row.bill.status === 'partially_paid' ? 'PARTIAL' : 'NOT PAID'}
                      tone={row.bill.status === 'partially_paid' ? 'warning' : 'danger'}
                    />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : (
          <View>
            <AppCard style={{ marginBottom: spacing.md, backgroundColor: colors.cardAlt }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>
                {selectedUnpaid.student.fullName} ({selectedUnpaid.student.registerNumber})
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                {formatMonthLabel(selectedUnpaid.bill.billingMonth)} • Remaining Balance:{' '}
                {formatINR(selectedUnpaid.bill.remainingBalance)}
              </Text>
            </AppCard>

            <FormField
              label="Amount Paid (₹)"
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="numeric"
              required
            />

            <Text style={[styles.fieldLbl, { color: colors.text }]}>Payment Mode *</Text>
            <View style={styles.modeRow}>
              {(
                [
                  { k: 'upi', label: 'UPI / GPay' },
                  { k: 'cash', label: 'Cash' },
                  { k: 'bank_transfer', label: 'Bank' },
                  { k: 'other', label: 'Other' },
                ] as { k: PaymentMode; label: string }[]
              ).map((m) => (
                <TouchableOpacity
                  key={m.k}
                  onPress={() => setPayMode(m.k)}
                  style={[
                    styles.modeChip,
                    {
                      backgroundColor: payMode === m.k ? colors.primary : colors.cardAlt,
                      borderColor: payMode === m.k ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: payMode === m.k ? colors.white : colors.text,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {payMode === 'upi' || payMode === 'bank_transfer' ? (
              <FormField
                label="UPI / Transaction Reference (Optional)"
                value={payUpiRef}
                onChangeText={setPayUpiRef}
                placeholder="e.g. GPAY4198223109"
              />
            ) : null}

            <FormField
              label="Payment Date (YYYY-MM-DD)"
              value={payDate}
              onChangeText={setPayDate}
              required
            />
            <FormField
              label="Remarks (Optional)"
              value={payRemarks}
              onChangeText={setPayRemarks}
              placeholder="e.g. Verified in GPay / Received cash"
            />

            <View style={{ gap: 10 }}>
              <AppButton
                title="Confirm & Save Payment"
                variant="accent"
                loading={payBusy}
                onPress={handleSaveManualPayment}
              />
              <AppButton
                title="Choose Another Student"
                variant="outline"
                onPress={() => setSelectedUnpaid(null)}
              />
            </View>
          </View>
        )}
      </AppModal>

      {/* Modal 2: Waiting Fee Paid Requests (Owner Checks GPay & Confirms/Rejects) */}
      <AppModal
        visible={claimsOpen}
        title="Waiting Fee Paid Requests"
        onClose={() => {
          setClaimsOpen(false);
          setRejectTarget(null);
        }}
      >
        {claimError ? <ErrorBanner message={claimError} /> : null}
        {rejectTarget ? (
          <View>
            <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 6 }}>
              Reject {rejectTarget.studentName}&apos;s {formatINR(rejectTarget.claimedAmount)} claim
            </Text>
            <FormField
              label="Reason"
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="e.g. Amount not received in GPay"
              multiline
              required
            />
            <View style={{ gap: 10 }}>
              <AppButton
                title="Confirm Not Received"
                variant="danger"
                loading={claimBusy}
                onPress={handleRejectClaim}
              />
              <AppButton
                title="Back"
                variant="outline"
                onPress={() => setRejectTarget(null)}
              />
            </View>
          </View>
        ) : waitingClaims.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 14 }}>
            No waiting fee payment confirmation requests right now.
          </Text>
        ) : (
          <View style={{ gap: 12 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              Check your GPay / bank account and confirm whether the payment was received:
            </Text>
            {waitingClaims.map((claim) => (
              <AppCard key={claim.id} style={{ backgroundColor: colors.cardAlt }}>
                <View style={styles.claimTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>
                      {claim.studentName}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                      {claim.registerNumber} • {formatMonthLabel(claim.billingMonth)}
                    </Text>
                  </View>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 17 }}>
                    {formatINR(claim.claimedAmount)}
                  </Text>
                </View>

                <Text style={{ color: colors.text, fontSize: 12, marginTop: 8 }}>
                  Mode: {claim.paymentMode.toUpperCase()}
                  {claim.upiReference ? ` • Ref: ${claim.upiReference}` : ''}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>
                  Sent: {formatDateDisplay(claim.createdAt)}
                  {claim.notes ? ` • ${claim.notes}` : ''}
                </Text>

                <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.md }}>
                  <AppButton
                    title="Confirm Paid"
                    variant="accent"
                    style={{ flex: 1, minHeight: 40 }}
                    loading={claimBusy}
                    icon={<Check size={15} color={colors.white} />}
                    onPress={() => void handleConfirmClaim(claim)}
                  />
                  <AppButton
                    title="Not Paid"
                    variant="danger"
                    style={{ flex: 1, minHeight: 40 }}
                    icon={<X size={15} color={colors.white} />}
                    onPress={() => {
                      setRejectTarget(claim);
                      setRejectReason('');
                      setClaimError(null);
                    }}
                  />
                </View>
              </AppCard>
            ))}
          </View>
        )}
      </AppModal>

      <ReceiptModal
        visible={!!receiptPayment}
        payment={receiptPayment}
        student={receiptPayment ? studentMap.get(receiptPayment.studentId) : undefined}
        settings={vanSettings}
        onClose={() => setReceiptPayment(null)}
      />
    </SafeAreaView>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  tone = 'neutral',
  onPress,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const accentBorder =
    tone === 'danger'
      ? colors.danger
      : tone === 'warning'
      ? colors.warning
      : tone === 'success'
      ? colors.success
      : colors.border;

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.75 : 1}
      onPress={onPress}
      style={[
        styles.kpiCard,
        {
          backgroundColor: colors.card,
          borderColor: accentBorder,
        },
      ]}
    >
      <View style={styles.kpiTop}>
        <Text style={[styles.kpiLabel, { color: colors.textMuted }]} numberOfLines={2}>
          {label}
        </Text>
        {icon}
      </View>
      <Text style={[styles.kpiVal, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.kpiSub, { color: colors.textMuted }]}>{sub}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: 12,
  },
  title: { fontSize: 22, fontWeight: '800', flex: 1 },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 6,
  },
  kpiLabel: { fontSize: 12, fontWeight: '700', flex: 1 },
  kpiVal: { fontSize: 22, fontWeight: '800', marginTop: 8 },
  kpiSub: { fontSize: 11, marginTop: 2 },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  fieldLbl: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  claimTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
});
