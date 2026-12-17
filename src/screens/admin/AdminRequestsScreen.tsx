import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ClipboardList, X } from 'lucide-react-native';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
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
import { FeePaymentClaim, Payment } from '../../types/domain';
import { formatDateDisplay, formatINR, formatMonthLabel } from '../../utils/formatters';
import { triggerLocalDemoNotification } from '../../utils/notifications';
import { radius, spacing } from '../../theme/theme';

export function AdminRequestsScreen() {
  const { colors } = useTheme();
  const { user, vanSettings, refreshVersion, notifyDataChanged } = useApp();

  const { data, loading, error, reload: load } = useAsyncData(async () => {
    const svc = getDataService();
    const [claims, students] = await Promise.all([
      svc.getFeePaymentClaims(),
      svc.getStudents(),
    ]);
    return { claims, students };
  }, [refreshVersion]);

  const claims = useMemo(() => {
    const raw = data?.claims ?? [];
    return [...raw].sort((a, b) => {
      if (a.status === 'waiting' && b.status !== 'waiting') return -1;
      if (a.status !== 'waiting' && b.status === 'waiting') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [data?.claims]);

  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [notReceivedTarget, setNotReceivedTarget] = useState<FeePaymentClaim | null>(null);
  const [notReceivedReason, setNotReceivedReason] = useState('');
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);

  const waitingCount = useMemo(
    () => claims.filter((c) => c.status === 'waiting').length,
    [claims]
  );

  const handleConfirmReceived = async (claim: FeePaymentClaim) => {
    if (!user || busy) return;
    setBusy(true);
    setActionError(null);
    setSuccessMsg(null);
    try {
      const res = await getDataService().confirmFeePaymentClaim(claim.id, user);
      setReceiptPayment(res.payment);
      setSuccessMsg(
        `Confirmed ${formatINR(res.payment.amount)} received from ${claim.studentName} (${res.payment.receiptNumber}).`
      );
      await triggerLocalDemoNotification(
        'Payment Confirmed',
        `Confirmed ${formatINR(res.payment.amount)} from ${claim.studentName}.`
      );
      notifyDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to confirm payment.');
    } finally {
      setBusy(false);
    }
  };

  const openNotReceivedModal = (claim: FeePaymentClaim) => {
    setNotReceivedTarget(claim);
    setNotReceivedReason('Payment not received in owner account');
    setActionError(null);
  };

  const handleSendNotReceived = async () => {
    if (!user || !notReceivedTarget || busy) return;
    setBusy(true);
    setActionError(null);
    setSuccessMsg(null);
    try {
      const res = await getDataService().rejectFeePaymentClaim(
        notReceivedTarget.id,
        notReceivedReason,
        user
      );
      setNotReceivedTarget(null);
      setSuccessMsg(`Sent "Payment Not Received" notice to ${res.studentName}.`);
      notifyDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to send notice.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View style={styles.topBar}>
        <Text style={[styles.title, { color: colors.text }]}>Requests</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>
          {waitingCount} waiting payment verification
        </Text>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {actionError && !notReceivedTarget ? <ErrorBanner message={actionError} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}
      </View>

      {loading && claims.length === 0 ? (
        <LoadingSkeleton />
      ) : (
        <FlatList
          data={claims}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="No payment requests"
              message="When students pay their bill and notify you, their requests will appear here."
              icon={<ClipboardList size={36} color={colors.textMuted} />}
            />
          }
          renderItem={({ item }) => (
            <AppCard style={{ marginBottom: spacing.md }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stuName, { color: colors.text }]}>
                    {item.studentName}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {item.registerNumber} • {formatMonthLabel(item.billingMonth)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={[styles.amountVal, { color: colors.primary }]}>
                    {formatINR(item.claimedAmount)}
                  </Text>
                  <StatusBadge
                    label={
                      item.status === 'waiting'
                        ? 'WAITING'
                        : item.status === 'confirmed'
                        ? 'CONFIRMED'
                        : 'NOT RECEIVED'
                    }
                    tone={
                      item.status === 'confirmed'
                        ? 'success'
                        : item.status === 'rejected'
                        ? 'danger'
                        : 'warning'
                    }
                  />
                </View>
              </View>

              <View style={[styles.infoBox, { backgroundColor: colors.cardAlt }]}>
                <InfoRow label="Payment Mode" value={item.paymentMode.toUpperCase()} />
                {item.upiReference ? (
                  <InfoRow label="UPI / Txn Ref" value={item.upiReference} />
                ) : null}
                <InfoRow label="Submitted On" value={formatDateDisplay(item.createdAt)} />
                {item.notes ? <InfoRow label="Student Note" value={item.notes} /> : null}
                {item.rejectionReason ? (
                  <InfoRow label="Owner Response" value={item.rejectionReason} />
                ) : null}
              </View>

              {item.status === 'waiting' ? (
                <View style={styles.btnRow}>
                  <AppButton
                    title="Confirm Received"
                    variant="accent"
                    style={{ flex: 1 }}
                    loading={busy}
                    icon={<Check size={16} color={colors.white} />}
                    onPress={() => void handleConfirmReceived(item)}
                  />
                  <AppButton
                    title="Not Received"
                    variant="danger"
                    style={{ flex: 1 }}
                    icon={<X size={16} color={colors.white} />}
                    onPress={() => openNotReceivedModal(item)}
                  />
                </View>
              ) : null}
            </AppCard>
          )}
        />
      )}

      {/* Payment Not Received Modal */}
      <AppModal
        visible={!!notReceivedTarget}
        title="Payment Not Received"
        onClose={() => setNotReceivedTarget(null)}
      >
        {actionError ? <ErrorBanner message={actionError} /> : null}
        {notReceivedTarget ? (
          <View>
            <Text style={[styles.modalHint, { color: colors.textMuted }]}>
              Notify {notReceivedTarget.studentName} ({formatINR(notReceivedTarget.claimedAmount)})
              that the payment was not received in your account.
            </Text>
            <FormField
              label="Message / Reason"
              value={notReceivedReason}
              onChangeText={setNotReceivedReason}
              placeholder="e.g. Payment not received in owner GPay account"
              multiline
              required
            />
            <AppButton
              title="Send Payment Not Received"
              variant="danger"
              loading={busy}
              onPress={handleSendNotReceived}
            />
          </View>
        ) : null}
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

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.infoLine}>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}: </Text>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600', flex: 1 }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  list: { padding: spacing.lg, paddingBottom: 32 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  stuName: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  amountVal: { fontSize: 17, fontWeight: '800' },
  infoBox: {
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    gap: 4,
  },
  infoLine: { flexDirection: 'row', flexWrap: 'wrap' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  modalHint: { fontSize: 13, marginBottom: spacing.md },
});
