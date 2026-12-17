import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IndianRupee, Info } from 'lucide-react-native';
import { ContactOwnerCard } from '../../components/ContactOwnerCard';
import { PayBillModal } from '../../components/PayBillModal';
import {
  AppButton,
  AppCard,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  StatusBadge,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import { MonthlyBill } from '../../types/domain';
import {
  formatINR,
  formatMonthLabel,
  getCurrentBillingMonth,
  getNextBillingMonth,
} from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

export function StudentPaymentsScreen() {
  const { colors } = useTheme();
  const { user, vanSettings, refreshVersion, notifyDataChanged } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const nextMonth = useMemo(() => getNextBillingMonth(currentMonth), [currentMonth]);

  const studentId = user?.studentId;
  const { data, loading, error, reload: load } = useAsyncData(
    async () => {
      const svc = getDataService();
      const [student, stops, bills, payments, claims] = await Promise.all([
        svc.getStudentById(studentId!),
        svc.getPickupStops(),
        svc.getMonthlyBills({ studentId: studentId! }),
        svc.getPayments({ studentId: studentId! }),
        svc.getFeePaymentClaims({ studentId: studentId! }),
      ]);
      return { student, stops, bills, payments, claims };
    },
    [studentId, refreshVersion],
    Boolean(studentId)
  );

  const student = data?.student ?? null;
  const stops = useMemo(() => data?.stops ?? [], [data?.stops]);
  const bills = useMemo(() => data?.bills ?? [], [data?.bills]);
  const payments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const claims = useMemo(() => data?.claims ?? [], [data?.claims]);

  const [selectedBill, setSelectedBill] = useState<MonthlyBill | null>(null);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const currentBill = useMemo(
    () => bills.find((b) => b.billingMonth === currentMonth) ?? null,
    [bills, currentMonth]
  );

  const previousMonthBalance = useMemo(
    () =>
      bills
        .filter((b) => b.billingMonth < currentMonth)
        .reduce((sum, b) => sum + Math.max(0, b.remainingBalance), 0),
    [bills, currentMonth]
  );

  const totalOutstanding = useMemo(
    () => bills.reduce((sum, b) => sum + Math.max(0, b.remainingBalance), 0),
    [bills]
  );

  const assignedStop = useMemo(
    () => stops.find((s) => s.id === student?.pickupStopId) ?? null,
    [stops, student?.pickupStopId]
  );

  const estimatedNextFee =
    student?.membershipStatus === 'active'
      ? (assignedStop?.monthlyFee ?? student.monthlyFee)
      : 0;

  const openPayModal = (bill: MonthlyBill) => {
    setSelectedBill(bill);
    setPayModalOpen(true);
  };

  const selectedBillPayments = useMemo(
    () =>
      selectedBill
        ? payments.filter((p) => p.billId === selectedBill.id && p.status === 'completed')
        : [],
    [payments, selectedBill]
  );

  const selectedWaitingClaim = useMemo(
    () =>
      selectedBill
        ? claims.find((c) => c.billId === selectedBill.id && c.status === 'waiting') ?? null
        : null,
    [claims, selectedBill]
  );

  const selectedRejectedClaim = useMemo(
    () =>
      selectedBill
        ? claims.find((c) => c.billId === selectedBill.id && c.status === 'rejected') ?? null
        : null,
    [claims, selectedBill]
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>Payments</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>
          Pay monthly fee by GPay or Cash and send confirmation request to owner
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}

        {loading && !student ? (
          <LoadingSkeleton />
        ) : (
          <>
            {/* Summary Card */}
            <AppCard style={{ marginTop: spacing.md, marginBottom: spacing.md }}>
              <Text style={[styles.secTitle, { color: colors.text }]}>
                Payment Overview
              </Text>
              <SummaryLine
                label={`${formatMonthLabel(currentMonth)} Fee`}
                value={currentBill ? formatINR(currentBill.totalPayable) : 'Not Generated'}
              />
              <SummaryLine
                label="Amount Already Paid (This Month)"
                value={formatINR(currentBill?.amountPaid ?? 0)}
                tone="success"
              />
              <SummaryLine
                label="Current Month Remaining Balance"
                value={formatINR(currentBill?.remainingBalance ?? 0)}
                tone={(currentBill?.remainingBalance ?? 0) > 0 ? 'danger' : 'success'}
              />
              {previousMonthBalance > 0 ? (
                <SummaryLine
                  label="Previous Month Balance"
                  value={formatINR(previousMonthBalance)}
                  tone="danger"
                />
              ) : null}
              <View style={[styles.totalLine, { borderTopColor: colors.border }]}>
                <Text style={[styles.totalLabel, { color: colors.text }]}>
                  Total Amount to Pay
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { color: totalOutstanding > 0 ? colors.danger : colors.success },
                  ]}
                >
                  {formatINR(totalOutstanding)}
                </Text>
              </View>
            </AppCard>

            {/* Estimated Future Fee */}
            <AppCard
              style={{
                marginBottom: spacing.md,
                backgroundColor: colors.infoBg,
                borderColor: colors.secondary,
              }}
            >
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Info size={18} color={colors.secondary} />
                <Text style={{ color: colors.secondary, fontWeight: '800', fontSize: 14 }}>
                  Estimated Future Fee — {formatMonthLabel(nextMonth)}
                </Text>
              </View>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', marginTop: 8 }}>
                {formatINR(estimatedNextFee)}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                Estimate based on your active stop ({assignedStop?.name ?? 'Unassigned'}), not a
                generated bill yet.
              </Text>
            </AppCard>

            {/* Monthly Bills */}
            <Text style={[styles.listHead, { color: colors.text }]}>Monthly Bills</Text>
            {bills.length === 0 ? (
              <EmptyState
                title="No generated bills"
                message="Monthly bills will appear here once the Admin generates them."
              />
            ) : (
              bills.map((b) => {
                const waitingClaim = claims.find(
                  (c) => c.billId === b.id && c.status === 'waiting'
                );
                const rejectedClaim = claims.find(
                  (c) => c.billId === b.id && c.status === 'rejected'
                );
                const isPaid = b.remainingBalance <= 0;
                return (
                  <AppCard key={b.id} style={{ marginBottom: spacing.md }}>
                    <View style={styles.rowBetween}>
                      <View>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                          {formatMonthLabel(b.billingMonth)}
                        </Text>
                        <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                          {b.stopNameSnapshot}
                        </Text>
                      </View>
                      <StatusBadge
                        label={
                          isPaid
                            ? 'PAID'
                            : b.status === 'partially_paid'
                            ? 'PARTIAL'
                            : 'NOT PAID'
                        }
                        tone={
                          isPaid
                            ? 'success'
                            : b.status === 'partially_paid'
                            ? 'warning'
                            : 'danger'
                        }
                      />
                    </View>
                    <View style={[styles.billNums, { borderTopColor: colors.border }]}>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                        Payable:{' '}
                        <Text style={{ color: colors.text, fontWeight: '700' }}>
                          {formatINR(b.totalPayable)}
                        </Text>
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                        Paid:{' '}
                        <Text style={{ color: colors.success, fontWeight: '700' }}>
                          {formatINR(b.amountPaid)}
                        </Text>
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                        Balance:{' '}
                        <Text
                          style={{
                            color: isPaid ? colors.success : colors.danger,
                            fontWeight: '700',
                          }}
                        >
                          {formatINR(b.remainingBalance)}
                        </Text>
                      </Text>
                    </View>

                    {!isPaid ? (
                      waitingClaim ? (
                        <View
                          style={[
                            styles.claimBadgeBox,
                            { backgroundColor: colors.warningBg, borderColor: colors.warning },
                          ]}
                        >
                          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700' }}>
                            Waiting Owner Approval ({formatINR(waitingClaim.claimedAmount)} •{' '}
                            {waitingClaim.paymentMode === 'cash' ? 'Cash' : 'GPay / UPI'}
                            {waitingClaim.upiReference ? ` • Ref: ${waitingClaim.upiReference}` : ''}
                            )
                          </Text>
                        </View>
                      ) : (
                        <View style={{ marginTop: spacing.md }}>
                          {rejectedClaim ? (
                            <Text
                              style={{
                                color: colors.danger,
                                fontSize: 11,
                                fontWeight: '600',
                                marginBottom: 6,
                              }}
                            >
                              Last request not verified: {rejectedClaim.rejectionReason}
                            </Text>
                          ) : null}
                          <AppButton
                            title="Pay Fees"
                            variant="accent"
                            style={{ minHeight: 40 }}
                            icon={<IndianRupee size={15} color={colors.white} />}
                            onPress={() => openPayModal(b)}
                          />
                        </View>
                      )
                    ) : (
                      <AppButton
                        title="View Bill Paid"
                        variant="outline"
                        style={{ marginTop: spacing.md, minHeight: 38 }}
                        onPress={() => openPayModal(b)}
                      />
                    )}
                  </AppCard>
                );
              })
            )}

            <View style={{ marginTop: spacing.xs }}>
              <ContactOwnerCard settings={vanSettings} />
            </View>
          </>
        )}
      </ScrollView>

      <PayBillModal
        visible={payModalOpen && Boolean(selectedBill)}
        onClose={() => {
          setPayModalOpen(false);
          setSelectedBill(null);
        }}
        billingMonth={selectedBill?.billingMonth ?? currentMonth}
        student={student}
        bill={selectedBill}
        vanSettings={vanSettings}
        payments={selectedBillPayments}
        waitingClaim={selectedWaitingClaim}
        rejectedClaim={selectedRejectedClaim}
        actor={user}
        onSubmitted={(msg) => {
          setSuccessMsg(msg);
          notifyDataChanged();
        }}
      />
    </SafeAreaView>
  );
}

function SummaryLine({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'success' | 'danger';
}) {
  const { colors } = useTheme();
  const valColor =
    tone === 'success' ? colors.success : tone === 'danger' ? colors.danger : colors.text;
  return (
    <View style={styles.sumLine}>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: valColor, fontSize: 14, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  secTitle: { fontSize: 16, fontWeight: '700', marginBottom: spacing.sm },
  sumLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  totalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    marginTop: 8,
    borderTopWidth: 1,
  },
  totalLabel: { fontSize: 15, fontWeight: '800' },
  totalValue: { fontSize: 18, fontWeight: '800' },
  listHead: { fontSize: 16, fontWeight: '700', marginBottom: spacing.sm },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billNums: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  claimBadgeBox: {
    marginTop: spacing.md,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
