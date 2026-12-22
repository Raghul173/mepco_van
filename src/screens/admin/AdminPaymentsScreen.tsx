import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarPlus, CheckCircle2, FileText, IndianRupee, Receipt, RotateCcw } from 'lucide-react-native';
import { BusBillModal } from '../../components/BusBillModal';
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
import { MonthlyBill, Payment } from '../../types/domain';
import {
  buildDueDate,
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  formatPaymentMode,
  getCurrentBillingMonth,
  getCurrentTimeDisplay,
  getNextBillingMonth,
  getPreviousBillingMonth,
  getTodayIsoDate,
} from '../../utils/formatters';
import { generateId } from '../../utils/validators';
import { radius, spacing } from '../../theme/theme';

type PayTab = 'bills' | 'transactions';
type BillFilter = 'all' | 'pending' | 'paid';

export function AdminPaymentsScreen() {
  const { colors, isDark } = useTheme();
  const { user, vanSettings, refreshVersion, notifyDataChanged } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const [activeTab, setActiveTab] = useState<PayTab>('bills');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [historyMonth, setHistoryMonth] = useState<string>('all');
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

  // Generate Bills + Bus Bill PDF preview modal
  const [genOpen, setGenOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(currentMonth);
  const [includeCarryForward, setIncludeCarryForward] = useState(false);
  const [genBusy, setGenBusy] = useState(false);
  const [busBillOpen, setBusBillOpen] = useState(false);
  const [busBillMonth, setBusBillMonth] = useState(currentMonth);
  const [busBillList, setBusBillList] = useState<MonthlyBill[] | null>(null);
  const [busBillNote, setBusBillNote] = useState<string | null>(null);

  // Mark as Paid modal (when clicking a pending student - full payment only)
  const [markPaidBill, setMarkPaidBill] = useState<MonthlyBill | null>(null);
  const [payModeText, setPayModeText] = useState('');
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

  const latestPaymentByBillId = useMemo(() => {
    const map = new Map<string, Payment>();
    for (const p of payments) {
      if (p.status === 'completed' && !map.has(p.billId)) {
        map.set(p.billId, p);
      }
    }
    return map;
  }, [payments]);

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
      if (!studentMap.has(b.studentId) && b.amountPaid === 0) return false;
      if (b.billingMonth !== selectedMonth) return false;
      if (billFilter === 'pending') return b.remainingBalance > 0;
      if (billFilter === 'paid') return b.remainingBalance <= 0;
      return true;
    });
  }, [bills, selectedMonth, billFilter, studentMap]);

  const filteredPayments = useMemo(() => {
    if (historyMonth === 'all') return payments;
    return payments.filter((p) => p.billingMonth === historyMonth);
  }, [payments, historyMonth]);

  const openMarkAsPaidModal = (bill: MonthlyBill) => {
    if (bill.remainingBalance <= 0) return;
    const now = new Date();
    setMarkPaidBill(bill);
    setPayModeText('');
    setPayUpiRef('');
    setPayRemarks('');
    setAutoDate(getTodayIsoDate(now));
    setAutoTime(getCurrentTimeDisplay(now));
    setIdempotencyKey(generateId('idem'));
    setModalError(null);
  };

  const openPaidBillDetails = (bill: MonthlyBill, linked?: Payment) => {
    if (linked) {
      setReceiptPayment(linked);
      return;
    }
    setReceiptPayment({
      id: `bill-${bill.id}`,
      receiptNumber: `BILL-${bill.billingMonth.replace('-', '')}`,
      idempotencyKey: bill.id,
      studentId: bill.studentId,
      billId: bill.id,
      billingMonth: bill.billingMonth,
      amount: bill.amountPaid > 0 ? bill.amountPaid : bill.totalPayable,
      paymentMode: 'Manual',
      paymentDate: bill.updatedAt.slice(0, 10),
      remarks: bill.notes || 'Paid in full',
      status: 'completed',
      recordedBy: vanSettings?.ownerName ?? 'Admin',
      createdAt: bill.updatedAt,
    });
  };

  const handleConfirmMarkPaid = async () => {
    if (!user || !markPaidBill || payBusy) return;
    const cleanMode = payModeText.trim();
    if (!cleanMode) {
      setModalError('Please enter the mode of payment (e.g. GPay, Cash, UPI, Bank Transfer).');
      return;
    }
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
          amount: markPaidBill.remainingBalance,
          paymentMode: cleanMode,
          upiReference: payUpiRef.trim() || undefined,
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
        `Marked ${stu?.fullName ?? 'Student'} paid (${formatINR(res.payment.amount)} via ${formatPaymentMode(
          res.payment.paymentMode
        )} on ${formatDateDisplay(stampDate)} at ${stampTime}).`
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
      const svc = getDataService();
      const res = await svc.generateMonthlyBills(
        {
          billingMonth: genMonth,
          dueDate: buildDueDate(genMonth, 28),
          includeCarryForward,
        },
        user
      );
      const updatedMonthBills = await svc.getMonthlyBills({ billingMonth: genMonth });
      const msg = `Generated ${res.created} bill(s) for ${formatMonthLabel(genMonth)} (${res.skipped} already existed).`;
      setGenOpen(false);
      setSelectedMonth(genMonth);
      setSuccessMsg(msg);
      setBusBillMonth(genMonth);
      setBusBillList(updatedMonthBills);
      setBusBillNote(msg);
      setBusBillOpen(true);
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

  const handleDeleteBill = (bill: MonthlyBill) => {
    if (!user) return;
    const stuName = studentMap.get(bill.studentId)?.fullName ?? 'Student';
    Alert.alert(
      'Delete Bill Record',
      `Delete ${formatMonthLabel(bill.billingMonth)} bill (${formatINR(bill.totalPayable)}) for ${stuName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await getDataService().deleteMonthlyBill(bill.id, user);
              setSuccessMsg(`Deleted ${formatMonthLabel(bill.billingMonth)} bill for ${stuName}.`);
              notifyDataChanged();
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err instanceof Error ? err.message : 'Unable to delete bill.'
              );
            }
          },
        },
      ]
    );
  };

  const handleDeletePayment = (payment: Payment) => {
    if (!user) return;
    const stuName = studentMap.get(payment.studentId)?.fullName ?? 'Student';
    Alert.alert(
      'Delete Payment Record',
      `Delete receipt ${payment.receiptNumber} (${formatINR(payment.amount)}) for ${stuName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await getDataService().deletePayment(payment.id, user);
              if (receiptPayment?.id === payment.id) setReceiptPayment(null);
              setSuccessMsg(`Deleted payment ${payment.receiptNumber}.`);
              notifyDataChanged();
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err instanceof Error ? err.message : 'Unable to delete payment.'
              );
            }
          },
        },
      ]
    );
  };

  const billBadgeTone = (status: MonthlyBill['status']) => {
    if (status === 'paid') return 'info';
    return 'neutral';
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
              <AppButton
                title="Bus Bill PDF"
                variant="outline"
                style={{ flex: 1 }}
                icon={<FileText size={16} color={colors.primary} />}
                onPress={() => {
                  setBusBillMonth(selectedMonth);
                  setBusBillList(null);
                  setBusBillNote(null);
                  setBusBillOpen(true);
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
              const linkedPayment = !isPending ? latestPaymentByBillId.get(item.id) : undefined;
              const paidDateStr = linkedPayment
                ? formatDateDisplay(linkedPayment.paymentDate)
                : formatDateDisplay(item.updatedAt);
              return (
                <TouchableOpacity
                  activeOpacity={0.84}
                  onPress={() => {
                    if (isPending) {
                      openMarkAsPaidModal(item);
                    } else {
                      openPaidBillDetails(item, linkedPayment);
                    }
                  }}
                  onLongPress={() => handleDeleteBill(item)}
                  style={[
                    styles.invoiceCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  {/* Top Row: Icon Badge + Student/Stop + Bold Amount */}
                  <View style={styles.invoiceTopRow}>
                    <View
                      style={[
                        styles.invoiceIconCircle,
                        {
                          backgroundColor: isDark ? colors.cardAlt : '#E0F2FE',
                        },
                      ]}
                    >
                      <FileText size={17} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stuName, { color: colors.text }]}>
                        {stu?.fullName ?? 'Former Student'}
                      </Text>
                      <Text style={[styles.meta, { color: colors.textMuted }]}>
                        {item.stopNameSnapshot} • {formatMonthLabel(item.billingMonth)}
                        {!isPending && linkedPayment
                          ? ` • ${formatPaymentMode(linkedPayment.paymentMode)}`
                          : ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.invoiceAmount,
                        { color: colors.text },
                      ]}
                    >
                      {formatINR(item.totalPayable)}
                    </Text>
                  </View>

                  <View style={[styles.dashedLine, { borderColor: colors.border }]} />

                  {/* Bottom Row: Payable/Paid/Balance + Status Badge + Mark Paid / Payment Date */}
                  <View style={styles.invoiceFooter}>
                    <View style={styles.footerLeft}>
                      <StatusBadge
                        label={isPending ? 'Pending' : 'Paid'}
                        tone={billBadgeTone(item.status)}
                      />
                      <Text style={[styles.footerMetaText, { color: colors.textMuted }]}>
                        Paid {formatINR(item.amountPaid)} • Bal{' '}
                        <Text
                          style={{
                            color: colors.primary,
                            fontWeight: '700',
                          }}
                        >
                          {formatINR(item.remainingBalance)}
                        </Text>
                      </Text>
                    </View>

                    {isPending ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => openMarkAsPaidModal(item)}
                        style={[styles.miniPillBtn, { backgroundColor: colors.primary }]}
                      >
                        <CheckCircle2 size={13} color={colors.white} />
                        <Text style={styles.miniPillBtnText}>Mark Paid</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.monthText, { color: colors.primary, fontWeight: '700' }]}>
                          Paid {paidDateStr}
                        </Text>
                        <Text style={[styles.monthText, { color: colors.textMuted }]}>
                          {formatMonthLabel(item.billingMonth)} • Tap for details
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: spacing.lg }}>
            <FilterChips
              options={[{ value: 'all', label: 'All Months' }, ...monthOptions]}
              selected={historyMonth}
              onSelect={setHistoryMonth}
            />
          </View>
          <FlatList
            data={filteredPayments}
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
              const isCompleted = item.status === 'completed';
              return (
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => setReceiptPayment(item)}
                  onLongPress={() => handleDeletePayment(item)}
                  style={[
                    styles.invoiceCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  {/* Top Row: Icon Badge + Name + Bold Amount */}
                  <View style={styles.invoiceTopRow}>
                    <View
                      style={[
                        styles.invoiceIconCircle,
                        {
                          backgroundColor: isCompleted
                            ? isDark
                              ? colors.cardAlt
                              : '#EAF5FF'
                            : colors.dangerBg,
                        },
                      ]}
                    >
                      <Receipt
                        size={17}
                        color={isCompleted ? colors.secondary : colors.danger}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stuName, { color: colors.text }]}>
                        {stu?.fullName ?? 'Former Student'}
                      </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {formatMonthLabel(item.billingMonth)} •{' '}
                      {formatPaymentMode(item.paymentMode)}
                      {item.upiReference ? ` • ${item.upiReference}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.invoiceAmount,
                      { color: isCompleted ? colors.text : colors.danger },
                    ]}
                  >
                    {formatINR(item.amount)}
                  </Text>
                </View>

                <View style={[styles.dashedLine, { borderColor: colors.border }]} />

                {/* Bottom Row: Receipt # + Status Pill + Date + Actions */}
                <View style={styles.invoiceFooter}>
                  <View style={styles.footerLeft}>
                    <Receipt size={13} color={colors.textMuted} />
                    <Text style={[styles.receiptIdSmall, { color: colors.textMuted }]}>
                      {item.receiptNumber}
                    </Text>
                    <StatusBadge
                      label={isCompleted ? 'Completed' : 'Reversed'}
                      tone={isCompleted ? 'success' : 'danger'}
                    />
                  </View>

                  <Text style={[styles.monthText, { color: colors.textMuted }]}>
                    {formatDateDisplay(item.paymentDate)}
                    {item.paymentTime ? `, ${item.paymentTime}` : ''}
                  </Text>
                </View>

                <View style={styles.billActions}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setReceiptPayment(item)}
                    style={[
                      styles.cardActionPill,
                      {
                        backgroundColor: isDark ? colors.cardAlt : '#F4F9FF',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Receipt size={14} color={colors.primary} />
                    <Text style={[styles.cardActionText, { color: colors.primary }]}>
                      View Receipt
                    </Text>
                  </TouchableOpacity>
                  {isCompleted ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        setReverseTarget(item);
                        setReverseReason('');
                        setModalError(null);
                      }}
                      style={[
                        styles.cardActionPill,
                        {
                          backgroundColor: colors.dangerBg,
                          borderColor: '#FECACA',
                        },
                      ]}
                    >
                      <RotateCcw size={14} color={colors.danger} />
                      <Text style={[styles.cardActionText, { color: colors.danger }]}>
                        Reverse
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }}
        />
        </View>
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
                {studentMap.get(markPaidBill.studentId)?.department ?? ''} •{' '}
                {formatMonthLabel(markPaidBill.billingMonth)}
              </Text>
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 16, marginTop: 6 }}>
                Full Amount to Pay: {formatINR(markPaidBill.remainingBalance)}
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
              label="Mode of Payment"
              value={payModeText}
              onChangeText={setPayModeText}
              placeholder="Type mode (e.g. GPay, Cash, UPI, Bank Transfer)"
              required
            />

            <View style={styles.chipsWrap}>
              {['GPay / UPI', 'Cash', 'Bank Transfer', 'PhonePe'].map((suggestion) => {
                const active = payModeText.trim().toLowerCase() === suggestion.toLowerCase();
                return (
                  <TouchableOpacity
                    key={suggestion}
                    onPress={() => setPayModeText(suggestion)}
                    style={[
                      styles.selectChip,
                      {
                        backgroundColor: active ? colors.primary : colors.cardAlt,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? colors.white : colors.text,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      {suggestion}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <FormField
              label="Transaction Reference (Optional)"
              value={payUpiRef}
              onChangeText={setPayUpiRef}
              placeholder="e.g. GPAY4198223109"
            />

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

      {/* Generate Monthly Bills Modal (Invoice-Style Clean Layout) */}
      <AppModal
        visible={genOpen}
        title="Generate Monthly Bills"
        onClose={() => setGenOpen(false)}
      >
        {modalError ? <ErrorBanner message={modalError} /> : null}
        <View style={styles.genHero}>
          <View style={styles.idTagRow}>
            <CalendarPlus size={15} color={colors.secondary} />
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700' }}>
              BILLING BATCH
            </Text>
            <StatusBadge label="Active Students" tone="info" />
          </View>
          <Text style={[styles.genTitleVal, { color: colors.text }]}>
            {formatMonthLabel(genMonth)}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
            Generates monthly fee bills based on each student&apos;s assigned pickup stop.
          </Text>
        </View>

        <View style={[styles.dashedLine, { borderColor: colors.border, marginVertical: spacing.md }]} />

        <View
          style={[
            styles.genInsetCard,
            {
              backgroundColor: isDark ? colors.cardAlt : '#F8FBFF',
              borderColor: colors.border,
            },
          ]}
        >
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
        </View>

        <View style={styles.dualModalBtns}>
          <AppButton
            title="Cancel"
            variant="outline"
            style={{ flex: 1, borderRadius: radius.full }}
            onPress={() => setGenOpen(false)}
          />
          <AppButton
            title="Generate Bills"
            variant="secondary"
            style={{ flex: 1, borderRadius: radius.full }}
            loading={genBusy}
            onPress={handleGenerateBills}
          />
        </View>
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

      {/* Generated Bus Bill PDF Preview & Export Modal */}
      <BusBillModal
        visible={busBillOpen}
        billingMonth={busBillMonth}
        bills={busBillList ?? bills}
        students={students}
        settings={vanSettings}
        summaryNote={busBillNote}
        onClose={() => {
          setBusBillOpen(false);
          setBusBillList(null);
        }}
      />
    </SafeAreaView>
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
  list: { padding: spacing.lg, paddingBottom: 112 },
  invoiceCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    marginBottom: spacing.md,
    shadowColor: '#0EA5E9',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  invoiceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  invoiceIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invoiceAmount: {
    fontSize: 17,
    fontWeight: '800',
  },
  dashedLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 11,
  },
  invoiceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    flexWrap: 'wrap',
  },
  footerMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  receiptIdSmall: {
    fontSize: 11,
    fontWeight: '700',
  },
  monthText: {
    fontSize: 11,
    fontWeight: '600',
  },
  miniPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  miniPillBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  cardActionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  cardActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  genHero: {
    paddingHorizontal: 2,
  },
  idTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  genTitleVal: {
    fontSize: 28,
    fontWeight: '900',
    marginTop: 6,
  },
  genInsetCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  dualModalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.lg,
  },
  stuName: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  billActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  autoStampBox: {
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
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
