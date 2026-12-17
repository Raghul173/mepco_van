import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Clock, IndianRupee, MapPin } from 'lucide-react-native';
import { ContactOwnerCard } from '../../components/ContactOwnerCard';
import { PayBillModal } from '../../components/PayBillModal';
import {
  AppButton,
  AppCard,
  ErrorBanner,
  LoadingSkeleton,
  StatusBadge,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import {
  formatINR,
  formatMonthLabel,
  getCurrentBillingMonth,
  getNextBillingMonth,
} from '../../utils/formatters';
import { spacing } from '../../theme/theme';

export function StudentHomeScreen({ navigation }: { navigation: any }) {
  const { colors } = useTheme();
  const { user, vanSettings, unreadNotifications, refreshVersion, notifyDataChanged } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const nextMonth = useMemo(() => getNextBillingMonth(currentMonth), [currentMonth]);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const studentId = user?.studentId;
  const { data, loading, refreshing, error, reload: load } = useAsyncData(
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

  const assignedStop = useMemo(
    () => stops.find((s) => s.id === student?.pickupStopId) ?? null,
    [stops, student?.pickupStopId]
  );

  const currentBill = useMemo(
    () => bills.find((b) => b.billingMonth === currentMonth) ?? null,
    [bills, currentMonth]
  );

  const currentBillPayments = useMemo(
    () =>
      currentBill
        ? payments.filter((p) => p.billId === currentBill.id && p.status === 'completed')
        : [],
    [payments, currentBill]
  );

  const waitingCurrentClaim = useMemo(
    () =>
      currentBill
        ? claims.find((c) => c.billId === currentBill.id && c.status === 'waiting') ?? null
        : null,
    [claims, currentBill]
  );

  const rejectedCurrentClaim = useMemo(
    () =>
      currentBill
        ? claims.find((c) => c.billId === currentBill.id && c.status === 'rejected') ?? null
        : null,
    [claims, currentBill]
  );

  const nextMonthExpected =
    assignedStop?.monthlyFee ?? (student ? student.monthlyFee : 0);

  const currentFeeLabel = !currentBill
    ? 'NO BILL YET'
    : currentBill.remainingBalance <= 0
    ? 'PAID'
    : currentBill.status === 'partially_paid'
    ? 'PARTIAL (NOT PAID)'
    : 'NOT PAID';

  const currentFeeTone = !currentBill
    ? 'info'
    : currentBill.remainingBalance <= 0
    ? 'success'
    : currentBill.status === 'partially_paid'
    ? 'warning'
    : 'danger';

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
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greeting, { color: colors.textMuted }]}>
              Welcome back,
            </Text>
            <Text style={[styles.title, { color: colors.text }]}>
              {student?.fullName ?? user?.fullName}
            </Text>
            {student ? (
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {student.registerNumber} • {student.department} ({student.academicYear})
              </Text>
            ) : null}
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('Profile', { screen: 'Notifications' })}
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
        {successMsg ? <SuccessBanner message={successMsg} /> : null}

        {loading && !student ? (
          <LoadingSkeleton />
        ) : student ? (
          <>
            {/* Current Plan: Pickup Stop Name, Time, Monthly Fare */}
            <AppCard style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
              <Text style={styles.heroLabel}>CURRENT PLAN • PICKUP STOP</Text>

              {assignedStop ? (
                <View style={{ marginTop: spacing.md }}>
                  <View style={styles.stopRow}>
                    <MapPin size={18} color={colors.accent} />
                    <Text style={styles.stopName}>{assignedStop.name}</Text>
                  </View>
                  <View style={styles.stopRow}>
                    <Clock size={15} color="#CBD5E1" />
                    <Text style={styles.stopMeta}>
                      Pickup Time: {assignedStop.pickupTime}
                    </Text>
                  </View>
                  <Text style={styles.feeHighlight}>
                    Monthly Fare: {formatINR(student.monthlyFee)}/month
                  </Text>
                </View>
              ) : (
                <View style={{ marginTop: spacing.md }}>
                  <Text style={styles.stopName}>No Pickup Stop Assigned Yet</Text>
                  <Text style={styles.stopMeta}>
                    Contact the van owner to assign your pickup stop.
                  </Text>
                </View>
              )}
            </AppCard>

            {/* 2 Boxes: Current Month Fees Paid/Not & Next Upcoming Bill */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={{ flex: 1 }}
                onPress={() => setPayModalOpen(true)}
              >
                <AppCard style={{ flex: 1 }}>
                  <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                    {formatMonthLabel(currentMonth)} Fee
                  </Text>
                  <View style={{ marginTop: 8 }}>
                    <StatusBadge label={currentFeeLabel} tone={currentFeeTone} />
                  </View>
                  <Text style={[styles.kpiMain, { color: colors.text }]}>
                    Paid: {formatINR(currentBill?.amountPaid ?? 0)}
                  </Text>
                  <Text
                    style={[
                      styles.kpiSub,
                      {
                        color:
                          (currentBill?.remainingBalance ?? 0) > 0
                            ? colors.danger
                            : colors.success,
                      },
                    ]}
                  >
                    Balance: {formatINR(currentBill?.remainingBalance ?? 0)}
                  </Text>
                </AppCard>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={{ flex: 1 }}
                onPress={() => navigation.navigate('Payments')}
              >
                <AppCard style={{ flex: 1 }}>
                  <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>
                    Next Upcoming Bill
                  </Text>
                  <Text style={[styles.kpiBig, { color: colors.primary }]}>
                    {formatINR(nextMonthExpected)}
                  </Text>
                  <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
                    {formatMonthLabel(nextMonth)} • Expected
                  </Text>
                  <Text
                    style={{
                      color: colors.secondary,
                      fontSize: 12,
                      fontWeight: '700',
                      marginTop: 6,
                    }}
                  >
                    Payments →
                  </Text>
                </AppCard>
              </TouchableOpacity>
            </View>

            {/* Pay Fees Action Button */}
            <AppButton
              title="Pay Fees"
              variant="accent"
              icon={<IndianRupee size={18} color={colors.white} />}
              style={{ marginTop: spacing.md }}
              onPress={() => setPayModalOpen(true)}
            />

            {/* Owner Details */}
            <View style={{ marginTop: spacing.md }}>
              <ContactOwnerCard settings={vanSettings} />
            </View>
          </>
        ) : null}
      </ScrollView>

      <PayBillModal
        visible={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        billingMonth={currentMonth}
        student={student}
        bill={currentBill}
        vanSettings={vanSettings}
        payments={currentBillPayments}
        waitingClaim={waitingCurrentClaim}
        rejectedClaim={rejectedCurrentClaim}
        actor={user}
        onSubmitted={(msg) => {
          setSuccessMsg(msg);
          notifyDataChanged();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: 12,
  },
  greeting: { fontSize: 12, fontWeight: '600' },
  title: { fontSize: 21, fontWeight: '800', marginTop: 2 },
  sub: { fontSize: 12, marginTop: 2 },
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
  heroLabel: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  stopName: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  stopMeta: { color: '#CBD5E1', fontSize: 13 },
  feeHighlight: {
    color: '#5EEAD4',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
  },
  kpiRow: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  kpiLabel: { fontSize: 12, fontWeight: '600' },
  kpiMain: { fontSize: 15, fontWeight: '800', marginTop: 10 },
  kpiBig: { fontSize: 22, fontWeight: '800', marginTop: 8 },
  kpiSub: { fontSize: 11, fontWeight: '600', marginTop: 2 },
});
