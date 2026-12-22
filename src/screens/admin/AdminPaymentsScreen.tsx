import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  Receipt,
  RotateCcw,
} from 'lucide-react-native';
import { BusBillModal } from '../../components/BusBillModal';
import { CenterBlurCardModal } from '../../components/CenterBlurCardModal';
import { CenterCardHeader, PillActionButton, PillInput } from '../../components/GlassUI';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  EmptyState,
  ErrorBanner,
  FilterChips,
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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

  // Mark as Paid modal (when clicking a pending student)
  const [markPaidBill, setMarkPaidBill] = useState<MonthlyBill | null>(null);
  const [cachedMarkPaidBill, setCachedMarkPaidBill] = useState<MonthlyBill | null>(null);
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
  const [cachedReverseTarget, setCachedReverseTarget] = useState<Payment | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);

  if (markPaidBill && markPaidBill !== cachedMarkPaidBill) {
    setCachedMarkPaidBill(markPaidBill);
  }
  if (reverseTarget && reverseTarget !== cachedReverseTarget) {
    setCachedReverseTarget(reverseTarget);
  }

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

  const monthBills = useMemo(() => {
    return bills.filter(
      (b) =>
        b.billingMonth === selectedMonth &&
        (studentMap.has(b.studentId) || b.amountPaid > 0)
    );
  }, [bills, selectedMonth, studentMap]);

  const billStats = useMemo(() => {
    let totalBilled = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let paidCount = 0;
    let pendingCount = 0;

    for (const b of monthBills) {
      totalBilled += b.totalPayable;
      totalCollected += b.amountPaid;
      const rem = Math.max(0, b.remainingBalance);
      totalPending += rem;
      if (rem > 0) {
        pendingCount += 1;
      } else {
        paidCount += 1;
      }
    }
    const percent =
      totalBilled > 0 ? Math.min(100, Math.round((totalCollected / totalBilled) * 100)) : 0;

    return {
      totalBilled,
      totalCollected,
      totalPending,
      paidCount,
      pendingCount,
      totalCount: monthBills.length,
      percent,
    };
  }, [monthBills]);

  const filteredBills = useMemo(() => {
    return monthBills.filter((b) => {
      if (billFilter === 'pending') return b.remainingBalance > 0;
      if (billFilter === 'paid') return b.remainingBalance <= 0;
      return true;
    });
  }, [monthBills, billFilter]);

  const filteredPayments = useMemo(() => {
    if (historyMonth === 'all') return payments;
    return payments.filter((p) => p.billingMonth === historyMonth);
  }, [payments, historyMonth]);

  const historyStats = useMemo(() => {
    let completedTotal = 0;
    let completedCount = 0;
    let reversedCount = 0;
    for (const p of filteredPayments) {
      if (p.status === 'completed') {
        completedTotal += p.amount;
        completedCount += 1;
      } else {
        reversedCount += 1;
      }
    }
    return { completedTotal, completedCount, reversedCount };
  }, [filteredPayments]);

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

  const activeMarkPaidBill = markPaidBill ?? cachedMarkPaidBill;
  const activeReverseTarget = reverseTarget ?? cachedReverseTarget;
  const glassCardBg = isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(255, 255, 255, 0.68)';
  const glassCardBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.92)';

  const heroGradient: readonly [string, string] = isDark
    ? ['#162E4E', '#112541']
    : ['#FFFFFF', '#E9F6FE'];

  const rowDivider = isDark ? colors.border : '#EEF4FA';
  const cardBorder = isDark ? colors.border : 'rgba(186, 230, 253, 0.55)';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {/* Compact Header with Inline Pill Actions */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Payments</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {activeTab === 'bills'
              ? `${formatMonthLabel(selectedMonth)} fee ledger`
              : 'All recorded receipts'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setGenMonth(selectedMonth);
              setModalError(null);
              setGenOpen(true);
            }}
            style={[styles.headerPillPrimary, { backgroundColor: colors.primary }]}
          >
            <CalendarPlus size={14} color="#FFFFFF" />
            <Text style={styles.headerPillPrimaryText}>Generate</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setBusBillMonth(selectedMonth);
              setBusBillList(null);
              setBusBillNote(null);
              setBusBillOpen(true);
            }}
            accessibilityLabel="Bus Bill PDF"
            style={[
              styles.headerPillOutline,
              { backgroundColor: colors.card, borderColor: cardBorder },
            ]}
          >
            <FileText size={14} color={colors.primary} />
            <Text style={[styles.headerPillOutlineText, { color: colors.primary }]}>
              PDF
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Clean Segmented Switcher */}
      <View
        style={[
          styles.tabsRow,
          { backgroundColor: colors.card, borderColor: cardBorder },
        ]}
      >
        {(
          [
            { key: 'bills', label: 'Monthly Fees' },
            { key: 'transactions', label: 'Payment History' },
          ] as { key: PayTab; label: string }[]
        ).map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              activeOpacity={0.85}
              onPress={() => {
                setActiveTab(t.key);
                setError(null);
              }}
              style={[
                styles.tabBtn,
                active && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? colors.white : colors.textMuted },
                ]}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}
      </View>

      {loading && bills.length === 0 ? (
        <LoadingSkeleton />
      ) : activeTab === 'bills' ? (
        <FlatList
          data={filteredBills}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={{ marginBottom: 12 }}>
              <FilterChips
                options={monthOptions}
                selected={selectedMonth}
                onSelect={setSelectedMonth}
              />

              {/* Structured Collection Summary Card */}
              <LinearGradient
                colors={heroGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.summaryHeroCard,
                  {
                    borderColor: isDark ? colors.border : 'rgba(186, 230, 253, 0.75)',
                    shadowColor: isDark ? '#000000' : '#0EA5E9',
                    shadowOpacity: isDark ? 0.28 : 0.1,
                  },
                ]}
              >
                <View style={styles.heroTopLine}>
                  <Text style={[styles.heroMonthLabel, { color: colors.textMuted }]}>
                    {formatMonthLabel(selectedMonth)} Collection
                  </Text>
                  <View
                    style={[
                      styles.percentBadge,
                      {
                        backgroundColor: isDark
                          ? 'rgba(14, 165, 233, 0.2)'
                          : '#DDF1FE',
                      },
                    ]}
                  >
                    <Text style={[styles.percentBadgeText, { color: colors.primary }]}>
                      {billStats.percent}% collected
                    </Text>
                  </View>
                </View>

                <View style={styles.heroAmountRow}>
                  <Text style={[styles.heroAmount, { color: colors.text }]}>
                    {formatINR(billStats.totalCollected)}
                  </Text>
                  <Text style={[styles.heroBilledSub, { color: colors.textMuted }]}>
                    of {formatINR(billStats.totalBilled)}
                  </Text>
                </View>

                {/* Thin Progress Track */}
                <View
                  style={[
                    styles.progressTrack,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255, 255, 255, 0.1)'
                        : 'rgba(2, 132, 199, 0.12)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${billStats.percent}%`,
                        backgroundColor: colors.primary,
                      },
                    ]}
                  />
                </View>

                {/* 3-Column Metrics */}
                <View
                  style={[
                    styles.metricsBar,
                    {
                      borderTopColor: isDark
                        ? 'rgba(255, 255, 255, 0.1)'
                        : 'rgba(15, 23, 42, 0.06)',
                    },
                  ]}
                >
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricVal, { color: colors.success }]}>
                      {formatINR(billStats.totalCollected)}
                    </Text>
                    <Text style={[styles.metricLbl, { color: colors.textMuted }]}>
                      Collected
                    </Text>
                  </View>
                  <View style={[styles.metricDivider, { backgroundColor: rowDivider }]} />
                  <View style={styles.metricCol}>
                    <Text
                      style={[
                        styles.metricVal,
                        {
                          color:
                            billStats.totalPending > 0 ? colors.danger : colors.primary,
                        },
                      ]}
                    >
                      {formatINR(billStats.totalPending)}
                    </Text>
                    <Text style={[styles.metricLbl, { color: colors.textMuted }]}>
                      Pending
                    </Text>
                  </View>
                  <View style={[styles.metricDivider, { backgroundColor: rowDivider }]} />
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricVal, { color: colors.text }]}>
                      {billStats.paidCount}/{billStats.totalCount}
                    </Text>
                    <Text style={[styles.metricLbl, { color: colors.textMuted }]}>
                      Paid
                    </Text>
                  </View>
                </View>
              </LinearGradient>

              {/* Section Header + Status Filter Segment */}
              <View style={styles.ledgerSectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Student Bills
                </Text>
                <View style={styles.statusFilterGroup}>
                  {(
                    [
                      { key: 'all', label: `All ${billStats.totalCount}` },
                      { key: 'pending', label: `Due ${billStats.pendingCount}` },
                      { key: 'paid', label: `Paid ${billStats.paidCount}` },
                    ] as { key: BillFilter; label: string }[]
                  ).map((opt) => {
                    const active = billFilter === opt.key;
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        activeOpacity={0.8}
                        onPress={() => setBillFilter(opt.key)}
                        style={[
                          styles.statusFilterPill,
                          {
                            backgroundColor: active ? colors.primary : colors.card,
                            borderColor: active ? colors.primary : cardBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusFilterText,
                            { color: active ? '#FFFFFF' : colors.textMuted },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          }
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
                  : "Tap 'Generate' above to create monthly bills for active students."
              }
              icon={<IndianRupee size={34} color={colors.textMuted} />}
            />
          }
          renderItem={({ item, index }) => {
            const stu = studentMap.get(item.studentId);
            const stuName = stu?.fullName ?? 'Former Student';
            const isPending = item.remainingBalance > 0;
            const linkedPayment = !isPending
              ? latestPaymentByBillId.get(item.id)
              : undefined;
            const paidDateStr = linkedPayment
              ? formatDateDisplay(linkedPayment.paymentDate)
              : formatDateDisplay(item.updatedAt);

            const isFirst = index === 0;
            const isLast = index === filteredBills.length - 1;

            return (
              <TouchableOpacity
                activeOpacity={0.78}
                onPress={() => {
                  if (isPending) {
                    openMarkAsPaidModal(item);
                  } else {
                    openPaidBillDetails(item, linkedPayment);
                  }
                }}
                onLongPress={() => handleDeleteBill(item)}
                style={[
                  styles.ledgerRow,
                  {
                    backgroundColor: colors.card,
                    borderColor: cardBorder,
                    borderBottomColor: isLast ? cardBorder : rowDivider,
                    borderTopWidth: isFirst ? 1 : 0,
                    borderBottomWidth: 1,
                    borderLeftWidth: 1,
                    borderRightWidth: 1,
                  },
                  isFirst && styles.ledgerRowFirst,
                  isLast && styles.ledgerRowLast,
                ]}
              >
                {/* Avatar + Status Dot */}
                <View style={styles.avatarWrap}>
                  <View
                    style={[
                      styles.avatarCircle,
                      {
                        backgroundColor: isPending
                          ? isDark
                            ? 'rgba(245, 158, 11, 0.16)'
                            : '#FEF3C7'
                          : isDark
                            ? 'rgba(14, 165, 233, 0.18)'
                            : '#E0F2FE',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarInitials,
                        { color: isPending ? colors.warning : colors.primary },
                      ]}
                    >
                      {getInitials(stuName)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.avatarDot,
                      {
                        backgroundColor: isPending ? colors.warning : colors.success,
                        borderColor: colors.card,
                      },
                    ]}
                  >
                    {isPending ? (
                      <Clock size={8} color="#FFFFFF" strokeWidth={2.5} />
                    ) : (
                      <Check size={8} color="#FFFFFF" strokeWidth={3} />
                    )}
                  </View>
                </View>

                {/* Student & Route Info */}
                <View style={styles.rowCenter}>
                  <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
                    {stuName}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.textMuted }]} numberOfLines={1}>
                    {item.stopNameSnapshot}
                    {isPending
                      ? item.amountPaid > 0
                        ? ` • Paid ${formatINR(item.amountPaid)}`
                        : ' • Payment due'
                      : linkedPayment
                        ? ` • ${formatPaymentMode(linkedPayment.paymentMode)} • ${paidDateStr}`
                        : ` • Paid ${paidDateStr}`}
                  </Text>
                </View>

                {/* Amount + Compact Status / Action */}
                <View style={styles.rowRight}>
                  <Text
                    style={[
                      styles.rowAmount,
                      { color: isPending ? colors.text : colors.success },
                    ]}
                  >
                    {formatINR(isPending ? item.remainingBalance : item.totalPayable)}
                  </Text>
                  {isPending ? (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => openMarkAsPaidModal(item)}
                      style={[styles.payNowPill, { backgroundColor: colors.primary }]}
                    >
                      <Text style={styles.payNowText}>Mark Paid</Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={[styles.paidCaption, { color: colors.textMuted }]}>
                      Receipt ▸
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      ) : (
        <FlatList
          data={filteredPayments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={{ marginBottom: 12 }}>
              <FilterChips
                options={[{ value: 'all', label: 'All Months' }, ...monthOptions]}
                selected={historyMonth}
                onSelect={setHistoryMonth}
              />

              {/* History Summary Strip */}
              <LinearGradient
                colors={heroGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.historySummaryCard,
                  {
                    borderColor: isDark ? colors.border : 'rgba(186, 230, 253, 0.75)',
                    shadowColor: isDark ? '#000000' : '#0EA5E9',
                    shadowOpacity: isDark ? 0.25 : 0.08,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.heroMonthLabel, { color: colors.textMuted }]}>
                    {historyMonth === 'all'
                      ? 'All-Time Collected'
                      : `${formatMonthLabel(historyMonth)} Collected`}
                  </Text>
                  <Text style={[styles.historyTotalVal, { color: colors.text }]}>
                    {formatINR(historyStats.completedTotal)}
                  </Text>
                </View>
                <View style={styles.historyCountCol}>
                  <StatusBadge
                    label={`${historyStats.completedCount} completed`}
                    tone="success"
                  />
                  {historyStats.reversedCount > 0 ? (
                    <StatusBadge
                      label={`${historyStats.reversedCount} reversed`}
                      tone="danger"
                    />
                  ) : null}
                </View>
              </LinearGradient>

              <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 14 }]}>
                Transactions
              </Text>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title="No transactions yet"
              message="Recorded manual payments will appear here."
              icon={<Receipt size={34} color={colors.textMuted} />}
            />
          }
          renderItem={({ item, index }) => {
            const stu = studentMap.get(item.studentId);
            const stuName = stu?.fullName ?? 'Former Student';
            const isCompleted = item.status === 'completed';
            const isFirst = index === 0;
            const isLast = index === filteredPayments.length - 1;

            return (
              <TouchableOpacity
                activeOpacity={0.78}
                onPress={() => setReceiptPayment(item)}
                onLongPress={() => handleDeletePayment(item)}
                style={[
                  styles.ledgerRow,
                  {
                    backgroundColor: colors.card,
                    borderColor: cardBorder,
                    borderBottomColor: isLast ? cardBorder : rowDivider,
                    borderTopWidth: isFirst ? 1 : 0,
                    borderBottomWidth: 1,
                    borderLeftWidth: 1,
                    borderRightWidth: 1,
                  },
                  isFirst && styles.ledgerRowFirst,
                  isLast && styles.ledgerRowLast,
                ]}
              >
                <View
                  style={[
                    styles.avatarCircle,
                    {
                      backgroundColor: isCompleted
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.16)'
                          : '#ECFDF5'
                        : colors.dangerBg,
                    },
                  ]}
                >
                  <Receipt
                    size={17}
                    color={isCompleted ? colors.success : colors.danger}
                  />
                </View>

                <View style={styles.rowCenter}>
                  <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
                    {stuName}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.textMuted }]} numberOfLines={1}>
                    {formatPaymentMode(item.paymentMode)} • {formatDateDisplay(item.paymentDate)}
                    {item.paymentTime ? `, ${item.paymentTime}` : ''}
                  </Text>
                  <Text style={[styles.receiptSubCode, { color: colors.textMuted }]} numberOfLines={1}>
                    {item.receiptNumber} • {formatMonthLabel(item.billingMonth)}
                    {!isCompleted ? ' • Reversed' : ''}
                  </Text>
                </View>

                <View style={styles.txRight}>
                  <Text
                    style={[
                      styles.rowAmount,
                      { color: isCompleted ? colors.success : colors.danger },
                    ]}
                  >
                    {isCompleted ? `+${formatINR(item.amount)}` : formatINR(item.amount)}
                  </Text>
                  {isCompleted ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        setReverseTarget(item);
                        setReverseReason('');
                        setModalError(null);
                      }}
                      hitSlop={6}
                      accessibilityLabel={`Reverse ${item.receiptNumber}`}
                      style={[
                        styles.reverseIconBtn,
                        { backgroundColor: colors.dangerBg },
                      ]}
                    >
                      <RotateCcw size={12} color={colors.danger} />
                      <Text style={[styles.reverseMiniText, { color: colors.danger }]}>
                        Reverse
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={[styles.reversedLabel, { color: colors.danger }]}>
                      Reversed
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Mark Pending Student as Paid Center Pop Card (Segmented Pill Form) */}
      <CenterBlurCardModal
        visible={!!markPaidBill}
        onClose={() => setMarkPaidBill(null)}
        maxWidth={395}
        maxHeightRatio={0.86}
      >
        {activeMarkPaidBill ? (
          <>
            <CenterCardHeader
              icon={<CheckCircle2 size={18} color={colors.primary} strokeWidth={2.1} />}
              title="Mark as Paid"
              subtitle={`${
                studentMap.get(activeMarkPaidBill.studentId)?.fullName ??
                activeMarkPaidBill.studentId
              } • ${formatMonthLabel(activeMarkPaidBill.billingMonth)}`}
              onClose={() => setMarkPaidBill(null)}
            />

            <ScrollView
              style={styles.modalScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              {modalError ? <ErrorBanner message={modalError} /> : null}

              <View
                style={[
                  styles.glassSummaryCard,
                  { backgroundColor: glassCardBg, borderColor: glassCardBorder },
                ]}
              >
                <View style={styles.summaryTopRow}>
                  <View>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '600' }}>
                      FULL AMOUNT TO PAY
                    </Text>
                    <Text
                      style={{
                        color: colors.primary,
                        fontWeight: '800',
                        fontSize: 24,
                        marginTop: 2,
                      }}
                    >
                      {formatINR(activeMarkPaidBill.remainingBalance)}
                    </Text>
                  </View>
                  <StatusBadge label={formatDateDisplay(autoDate)} tone="info" />
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 11.5, marginTop: 4 }}>
                  Auto-stamped at {autoTime} •{' '}
                  {studentMap.get(activeMarkPaidBill.studentId)?.department ?? 'Student'}
                </Text>
              </View>

              <View style={styles.pillStack}>
                <PillInput
                  label="Mode of Payment *"
                  value={payModeText}
                  onChangeText={setPayModeText}
                  placeholder="e.g. GPay, Cash, UPI, Bank Transfer"
                />

                <View style={styles.chipsWrap}>
                  {['GPay / UPI', 'Cash', 'Bank Transfer', 'PhonePe'].map((suggestion) => {
                    const active =
                      payModeText.trim().toLowerCase() === suggestion.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={suggestion}
                        activeOpacity={0.8}
                        onPress={() => setPayModeText(suggestion)}
                        style={[
                          styles.selectChip,
                          {
                            backgroundColor: active
                              ? colors.primary
                              : isDark
                                ? 'rgba(255, 255, 255, 0.08)'
                                : 'rgba(255, 255, 255, 0.72)',
                            borderColor: active ? colors.primary : glassCardBorder,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? '#FFFFFF' : colors.text,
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

                <View style={styles.splitRow}>
                  <PillInput
                    label="Transaction Ref"
                    variant="left"
                    value={payUpiRef}
                    onChangeText={setPayUpiRef}
                    placeholder="GPAY4198..."
                  />
                  <PillInput
                    label="Remarks"
                    variant="right"
                    value={payRemarks}
                    onChangeText={setPayRemarks}
                    placeholder="Verified / Cash"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={{ marginTop: 14, flexShrink: 0 }}>
              <PillActionButton
                title="Confirm Payment"
                variant="primary"
                loading={payBusy}
                onPress={() => void handleConfirmMarkPaid()}
              />
            </View>
          </>
        ) : null}
      </CenterBlurCardModal>

      {/* Generate Monthly Bills Center Pop Card */}
      <CenterBlurCardModal
        visible={genOpen}
        onClose={() => setGenOpen(false)}
        maxWidth={390}
        maxHeightRatio={0.82}
      >
        <CenterCardHeader
          icon={<CalendarPlus size={18} color={colors.primary} strokeWidth={2.1} />}
          title="Generate Bills"
          subtitle="Billing batch for active students"
          onClose={() => setGenOpen(false)}
        />

        <ScrollView
          style={styles.modalScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {modalError ? <ErrorBanner message={modalError} /> : null}

          <View
            style={[
              styles.glassSummaryCard,
              { backgroundColor: glassCardBg, borderColor: glassCardBorder },
            ]}
          >
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
              TARGET BILLING PERIOD
            </Text>
            <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 3 }}>
              {formatMonthLabel(genMonth)}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
              Generates monthly fee bills from each student&apos;s assigned pickup stop.
            </Text>
          </View>

          <View style={styles.pillStack}>
            <PillInput
              label="Billing Month (YYYY-MM) *"
              value={genMonth}
              onChangeText={setGenMonth}
              placeholder="2026-12"
            />

            <View
              style={[
                styles.switchPillCard,
                { backgroundColor: glassCardBg, borderColor: glassCardBorder },
              ]}
            >
              <Text style={{ color: colors.text, flex: 1, fontSize: 13, fontWeight: '600' }}>
                Carry forward unpaid balances from prior months
              </Text>
              <Switch value={includeCarryForward} onValueChange={setIncludeCarryForward} />
            </View>
          </View>
        </ScrollView>

        <View style={styles.dualModalBtns}>
          <PillActionButton
            title="Cancel"
            variant="glass"
            onPress={() => setGenOpen(false)}
            style={{ flex: 1 }}
          />
          <PillActionButton
            title="Generate Bills"
            variant="primary"
            loading={genBusy}
            onPress={() => void handleGenerateBills()}
            style={{ flex: 1.2 }}
          />
        </View>
      </CenterBlurCardModal>

      {/* Reverse Payment Transaction Center Pop Card */}
      <CenterBlurCardModal
        visible={!!reverseTarget}
        onClose={() => setReverseTarget(null)}
        maxWidth={385}
        maxHeightRatio={0.8}
      >
        <CenterCardHeader
          icon={<RotateCcw size={18} color={colors.danger} strokeWidth={2.1} />}
          title="Reverse Payment"
          subtitle={activeReverseTarget?.receiptNumber}
          tone="danger"
          onClose={() => setReverseTarget(null)}
        />

        <ScrollView
          style={styles.modalScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {modalError ? <ErrorBanner message={modalError} /> : null}

          <View
            style={[
              styles.glassSummaryCard,
              {
                backgroundColor: isDark
                  ? 'rgba(239, 68, 68, 0.12)'
                  : 'rgba(254, 226, 226, 0.65)',
                borderColor: isDark
                  ? 'rgba(248, 113, 113, 0.3)'
                  : 'rgba(252, 165, 165, 0.7)',
              },
            ]}
          >
            <Text
              style={{
                color: isDark ? '#FCA5A5' : colors.danger,
                fontSize: 12.5,
                fontWeight: '600',
              }}
            >
              Financial transactions are never deleted. Reversing creates an audit log and restores
              the student&apos;s bill balance.
            </Text>
          </View>

          <PillInput
            label="Mandatory Reversal Reason *"
            value={reverseReason}
            onChangeText={setReverseReason}
            placeholder="e.g. Wrong student selected / UPI bounced"
            multiline
          />
        </ScrollView>

        <View style={styles.dualModalBtns}>
          <PillActionButton
            title="Cancel"
            variant="glass"
            onPress={() => setReverseTarget(null)}
            style={{ flex: 1 }}
          />
          <PillActionButton
            title="Confirm Reversal"
            variant="danger"
            loading={reverseBusy}
            onPress={() => void handleConfirmReverse()}
            style={{ flex: 1.25 }}
          />
        </View>
      </CenterBlurCardModal>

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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 10,
    gap: 10,
  },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerPillPrimary: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerPillPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  headerPillOutline: {
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerPillOutlineText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginBottom: 10,
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.full,
    alignItems: 'center',
  },
  tabText: { fontSize: 12.5, fontWeight: '700' },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: 2,
    paddingBottom: 112,
  },
  summaryHeroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    marginTop: 8,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 3,
  },
  heroTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroMonthLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  percentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  percentBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  heroAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
  },
  heroAmount: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  heroBilledSub: {
    fontSize: 13,
    fontWeight: '500',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  metricLbl: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 26,
  },
  ledgerSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusFilterGroup: {
    flexDirection: 'row',
    gap: 5,
  },
  statusFilterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  statusFilterText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 12,
  },
  ledgerRowFirst: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  ledgerRowLast: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 14,
    fontWeight: '800',
  },
  avatarDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCenter: {
    flex: 1,
  },
  rowName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  receiptSubCode: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  payNowPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  payNowText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  paidCaption: {
    fontSize: 11,
    fontWeight: '600',
  },
  historySummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    marginTop: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
    elevation: 2,
  },
  historyTotalVal: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 3,
    letterSpacing: -0.4,
  },
  historyCountCol: {
    alignItems: 'flex-end',
    gap: 5,
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  reverseIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  reverseMiniText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  reversedLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  modalScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  glassSummaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  pillStack: {
    gap: 10,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  selectChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  switchPillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dualModalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    flexShrink: 0,
  },
});
