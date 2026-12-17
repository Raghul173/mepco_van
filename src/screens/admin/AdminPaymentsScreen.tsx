import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarPlus, CheckCircle2, IndianRupee, Receipt, RotateCcw } from 'lucide-react-native';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ErrorBanner,
  FilterChips,
  FormField,
  LoadingSkeleton,
  StatusBadge,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import { MonthlyBill, Payment, PaymentMode } from '../../types/domain';
import {
  buildDueDate,
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  getCurrentBillingMonth,
  getCurrentTimeDisplay,
  getNextBillingMonth,
  getPreviousBillingMonth,
  getTodayIsoDate,
} from '../../utils/formatters';
import { triggerLocalDemoNotification } from '../../utils/notifications';
import { generateId } from '../../utils/validators';
import { radius, spacing } from '../../theme/theme';

type PayTab = 'bills' | 'transactions';
type BillFilter = 'all' | 'pending' | 'paid';

export function AdminPaymentsScreen() {
  const { colors } = useTheme();
  const { user, vanSettings, refreshVersion, notifyDataChanged } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const [activeTab, setActiveTab] = useState<PayTab>('bills');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [billFilter, setBillFilter] = useState<BillFilter>('all');

  const { data, loading, error, setError, reload: load } = useAsyncData(async () => {
    const svc = getDataService();
    const [students, bills, payments] = await Promise.all([
      svc.getStudents(),
      svc.getMonthlyBills(),
      svc.getPayments(),
    ]);
    return { students, bills, payments };
  }, [refreshVersion]);

  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const bills = useMemo(() => data?.bills ?? [], [data?.bills]);
  const payments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Generate Bills modal
  const [genOpen, setGenOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(currentMonth);
  const [includeCarryForward, setIncludeCarryForward] = useState(false);
  const [genBusy, setGenBusy] = useState(false);

  // Mark as Paid modal (when clicking a pending student)
  const [markPaidBill, setMarkPaidBill] = useState<MonthlyBill | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('upi');
  const [payUpiRef, setPayUpiRef] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [autoDate, setAutoDate] = useState(getTodayIsoDate());
  const [autoTime, setAutoTime] = useState(getCurrentTimeDisplay());
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateId('idem'));
  const [payBusy, setPayBusy] = useState(false);

  // Receipt & Reversal
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [reverseTarget, setReverseTarget] = useState<Payment | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>([
      getPreviousBillingMonth(currentMonth),
      currentMonth,
      getNextBillingMonth(currentMonth),
      ...bills.map((b) => b.billingMonth),
    ]);
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((m) => ({ value: m, label: formatMonthLabel(m) }));
  }, [bills, currentMonth]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (b.billingMonth !== selectedMonth) return false;
      if (billFilter === 'pending') return b.remainingBalance > 0;
      if (billFilter === 'paid') return b.remainingBalance <= 0;
      return true;
    });
  }, [bills, selectedMonth, billFilter]);

  const openMarkAsPaidModal = (bill: MonthlyBill) => {
    if (bill.remainingBalance <= 0) return;
    const now = new Date();
    setMarkPaidBill(bill);
    setPayAmount(String(bill.remainingBalance));
    setPayMode('upi');
    setPayUpiRef('');
    setPayRemarks('');
    setAutoDate(getTodayIsoDate(now));
    setAutoTime(getCurrentTimeDisplay(now));
    setIdempotencyKey(generateId('idem'));
    setModalError(null);
  };

  const handleConfirmMarkPaid = async () => {
    if (!user || !markPaidBill || payBusy) return;
    setPayBusy(true);
    setModalError(null);
    setSuccessMsg(null);
    const now = new Date();
    const stampDate = getTodayIsoDate(now);
    const stampTime = getCurrentTimeDisplay(now);

    try {
      const res = await getDataService().recordManualPayment(
        {
          idempotencyKey,
          studentId: markPaidBill.studentId,
          billId: markPaidBill.id,
          amount: Number(payAmount),
          paymentMode: payMode,
          upiReference: payMode === 'upi' || payMode === 'bank_transfer' ? payUpiRef : undefined,
          paymentDate: stampDate,
          paymentTime: stampTime,
          remarks: payRemarks,
        },
        user
      );
      const stu = studentMap.get(markPaidBill.studentId);
      setMarkPaidBill(null);
      setReceiptPayment(res.payment);
      setSuccessMsg(
        `Marked ${stu?.fullName ?? 'Student'} paid (${formatINR(res.payment.amount)} on ${formatDateDisplay(
          stampDate
        )} at ${stampTime}).`
      );
      await triggerLocalDemoNotification(
        'Payment Recorded',
        `${formatINR(res.payment.amount)} received (${res.payment.receiptNumber}).`
      );
      notifyDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to mark payment as paid.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleGenerateBills = async () => {
    if (!user || genBusy) return;
    setGenBusy(true);
    setModalError(null);
    setSuccessMsg(null);
    try {
      const res = await getDataService().generateMonthlyBills(
        {
          billingMonth: genMonth,
          dueDate: buildDueDate(genMonth, 28),
          includeCarryForward,
        },
        user
      );
      setGenOpen(false);
      setSelectedMonth(genMonth);
      setSuccessMsg(
        `Generated ${res.created} bill(s) for ${formatMonthLabel(genMonth)} (${res.skipped} already existed).`
      );
      notifyDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to generate bills.');
    } finally {
      setGenBusy(false);
    }
  };

  const handleConfirmReverse = async () => {
    if (!user || !reverseTarget || reverseBusy) return;
    setReverseBusy(true);
    setModalError(null);
    try {
      const res = await getDataService().reversePayment(
        { paymentId: reverseTarget.id, reason: reverseReason },
        user
      );
      setReverseTarget(null);
      setReverseReason('');
      setSuccessMsg(
        `Reversed ${res.reversedPayment.receiptNumber}. Audit log recorded and bill recalculated.`
      );
      notifyDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to reverse payment.');
    } finally {
      setReverseBusy(false);
    }
  };

  const billBadgeTone = (status: MonthlyBill['status']) => {
    if (status === 'paid') return 'success';
    if (status === 'partially_paid') return 'warning';
    return 'danger';
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View style={styles.topBar}>
        <Text style={[styles.title, { color: colors.text }]}>Fees & Manual Payments</Text>
      </View>

      {/* Segmented Tabs */}
      <View
        style={[
          styles.tabsRow,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {(
          [
            { key: 'bills', label: 'All & Pending Fees' },
            { key: 'transactions', label: 'Payment History' },
          ] as { key: PayTab; label: string }[]
        ).map((t) => (
          <TouchableOpacity
            key={t.key}
            onPress={() => {
              setActiveTab(t.key);
              setError(null);
            }}
            style={[
              styles.tabBtn,
              activeTab === t.key && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              style={[
                styles.tabText,
                { color: activeTab === t.key ? colors.white : colors.textMuted },
              ]}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}
      </View>

      {loading && bills.length === 0 ? (
        <LoadingSkeleton />
      ) : activeTab === 'bills' ? (
        <View style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: spacing.lg }}>
            <View style={styles.actionBar}>
              <AppButton
                title="Generate Bills"
                variant="secondary"
                style={{ flex: 1 }}
                icon={<CalendarPlus size={16} color={colors.white} />}
                onPress={() => {
                  setGenMonth(selectedMonth);
                  setModalError(null);
                  setGenOpen(true);
                }}
              />
            </View>
            <FilterChips
              options={monthOptions}
              selected={selectedMonth}
              onSelect={setSelectedMonth}
            />
            <FilterChips
              options={[
                { value: 'all', label: 'All Students' },
                { value: 'pending', label: 'Pending Students' },
                { value: 'paid', label: 'Paid' },
              ]}
              selected={billFilter}
              onSelect={(v) => setBillFilter(v as BillFilter)}
            />
          </View>

          <FlatList
            data={filteredBills}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <EmptyState
                title={
                  billFilter === 'pending'
                    ? 'No pending students'
                    : 'No bills for this month'
                }
                message={
                  billFilter === 'pending'
                    ? 'All generated bills for this month have been paid.'
                    : "Tap 'Generate Bills' to create monthly bills for active students."
                }
                icon={<IndianRupee size={34} color={colors.textMuted} />}
              />
            }
            renderItem={({ item }) => {
              const stu = studentMap.get(item.studentId);
              const isPending = item.remainingBalance > 0;
              return (
                <TouchableOpacity
                  activeOpacity={isPending ? 0.78 : 1}
                  onPress={() => {
                    if (isPending) openMarkAsPaidModal(item);
                  }}
                >
                  <AppCard style={{ marginBottom: spacing.md }}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.stuName, { color: colors.text }]}>
                          {stu?.fullName ?? item.studentId}
                        </Text>
                        <Text style={[styles.meta, { color: colors.textMuted }]}>
                          {stu?.registerNumber} • {item.stopNameSnapshot}
                        </Text>
                      </View>
                      <StatusBadge
                        label={
                          isPending
                            ? item.status === 'partially_paid'
                              ? 'PARTIAL'
                              : 'PENDING'
                            : 'PAID'
                        }
                        tone={billBadgeTone(item.status)}
                      />
                    </View>

                    <View style={[styles.billGrid, { borderTopColor: colors.border }]}>
                      <BillStat label="Total Payable" value={formatINR(item.totalPayable)} />
                      <BillStat label="Paid" value={formatINR(item.amountPaid)} tone="success" />
                      <BillStat
                        label="Balance"
                        value={formatINR(item.remainingBalance)}
                        tone={isPending ? 'danger' : 'success'}
                      />
                    </View>

                    {isPending ? (
                      <AppButton
                        title="Mark as Paid"
                        variant="accent"
                        style={{ marginTop: spacing.md, minHeight: 40 }}
                        icon={<CheckCircle2 size={16} color={colors.white} />}
                        onPress={() => openMarkAsPaidModal(item)}
                      />
                    ) : null}
                  </AppCard>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="No transactions yet"
              message="Recorded manual payments will appear here."
              icon={<Receipt size={34} color={colors.textMuted} />}
            />
          }
          renderItem={({ item }) => {
            const stu = studentMap.get(item.studentId);
            return (
              <AppCard style={{ marginBottom: spacing.md }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stuName, { color: colors.text }]}>
                      {stu?.fullName ?? item.studentId}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {item.receiptNumber} • {formatMonthLabel(item.billingMonth)} •{' '}
                      {item.paymentMode.toUpperCase()}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {formatDateDisplay(item.paymentDate)}
                      {item.paymentTime ? `, ${item.paymentTime}` : ''}
                      {item.upiReference ? ` • Ref: ${item.upiReference}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: '800',
                        color: item.status === 'reversed' ? colors.danger : colors.success,
                      }}
                    >
                      {formatINR(item.amount)}
                    </Text>
                    <StatusBadge
                      label={item.status === 'completed' ? 'COMPLETED' : 'REVERSED'}
                      tone={item.status === 'completed' ? 'success' : 'danger'}
                    />
                  </View>
                </View>

                <View style={styles.billActions}>
                  <AppButton
                    title="View Receipt"
                    variant="outline"
                    style={{ flex: 1, minHeight: 38 }}
                    icon={<Receipt size={15} color={colors.primary} />}
                    onPress={() => setReceiptPayment(item)}
                  />
                  {item.status === 'completed' ? (
                    <AppButton
                      title="Reverse"
                      variant="danger"
                      style={{ flex: 1, minHeight: 38 }}
                      icon={<RotateCcw size={15} color={colors.white} />}
                      onPress={() => {
                        setReverseTarget(item);
                        setReverseReason('');
                        setModalError(null);
                      }}
                    />
                  ) : null}
                </View>
              </AppCard>
            );
          }}
        />
      )}

      {/* Mark Pending Student as Paid Modal (Auto Date & Time) */}
      <AppModal
        visible={!!markPaidBill}
        title="Mark Student as Paid"
        onClose={() => setMarkPaidBill(null)}
      >
        {modalError ? <ErrorBanner message={modalError} /> : null}
        {markPaidBill ? (
          <View>
            <AppCard style={{ marginBottom: spacing.md, backgroundColor: colors.cardAlt }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>
                {studentMap.get(markPaidBill.studentId)?.fullName ?? markPaidBill.studentId}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                {studentMap.get(markPaidBill.studentId)?.registerNumber} •{' '}
                {formatMonthLabel(markPaidBill.billingMonth)}
              </Text>
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 14, marginTop: 6 }}>
                Pending Balance: {formatINR(markPaidBill.remainingBalance)}
              </Text>
            </AppCard>

            <View
              style={[
                styles.autoStampBox,
                { backgroundColor: colors.infoBg, borderColor: colors.secondary },
              ]}
            >
              <Text style={{ color: colors.secondary, fontSize: 12, fontWeight: '700' }}>
                Auto Date &amp; Time Attached: {formatDateDisplay(autoDate)}, {autoTime}
              </Text>
            </View>

            <FormField
              label="Amount Paid (₹)"
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="numeric"
              required
            />

            <Text style={[styles.fieldLbl, { color: colors.text }]}>Payment Mode *</Text>
            <View style={styles.chipsWrap}>
              {(
                [
                  { k: 'upi', label: 'UPI / GPay' },
                  { k: 'cash', label: 'Cash' },
                  { k: 'bank_transfer', label: 'Bank Transfer' },
                  { k: 'other', label: 'Other' },
                ] as { k: PaymentMode; label: string }[]
              ).map((m) => (
                <TouchableOpacity
                  key={m.k}
                  onPress={() => setPayMode(m.k)}
                  style={[
                    styles.selectChip,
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
              label="Remarks (Optional)"
              value={payRemarks}
              onChangeText={setPayRemarks}
              placeholder="e.g. Verified in GPay / Paid cash"
            />

            <AppButton
              title="Mark as Paid"
              variant="accent"
              loading={payBusy}
              onPress={handleConfirmMarkPaid}
            />
          </View>
        ) : null}
      </AppModal>

      {/* Generate Monthly Bills Modal */}
      <AppModal
        visible={genOpen}
        title="Generate Monthly Bills"
        onClose={() => setGenOpen(false)}
      >
        {modalError ? <ErrorBanner message={modalError} /> : null}
        <FormField
          label="Billing Month (YYYY-MM)"
          value={genMonth}
          onChangeText={setGenMonth}
          required
        />
        <View style={styles.switchRow}>
          <Text style={{ color: colors.text, flex: 1, fontSize: 13, fontWeight: '600' }}>
            Carry forward unpaid balances from prior months
          </Text>
          <Switch value={includeCarryForward} onValueChange={setIncludeCarryForward} />
        </View>
        <AppButton
          title="Generate Bills for Active Students"
          variant="secondary"
          loading={genBusy}
          onPress={handleGenerateBills}
        />
      </AppModal>

      {/* Reverse Payment Modal */}
      <AppModal
        visible={!!reverseTarget}
        title="Reverse Payment Transaction"
        onClose={() => setReverseTarget(null)}
      >
        {modalError ? <ErrorBanner message={modalError} /> : null}
        <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: spacing.md }}>
          Financial transactions are never deleted. Reversing creates an audit log and restores the
          student&apos;s bill balance.
        </Text>
        <FormField
          label="Mandatory Reversal Reason"
          value={reverseReason}
          onChangeText={setReverseReason}
          placeholder="e.g. Wrong student selected / UPI bounced"
          multiline
          required
        />
        <AppButton
          title="Confirm Reversal"
          variant="danger"
          loading={reverseBusy}
          onPress={handleConfirmReverse}
        />
      </AppModal>

      {/* Receipt Modal */}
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

function BillStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success' | 'danger';
}) {
  const { colors } = useTheme();
  const color =
    tone === 'success' ? colors.success : tone === 'danger' ? colors.danger : colors.text;
  return (
    <View>
      <Text style={{ fontSize: 11, color: colors.textMuted }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: '800', color }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '800' },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  actionBar: { flexDirection: 'row', gap: 10, marginBottom: spacing.sm },
  list: { padding: spacing.lg, paddingBottom: 32 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  stuName: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  billGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  billActions: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  autoStampBox: {
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  fieldLbl: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 4 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  selectChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: spacing.md,
  },
});
