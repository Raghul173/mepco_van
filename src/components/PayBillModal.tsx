import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Banknote, CheckCircle2, QrCode, Send, Smartphone } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { getDataService } from '../services/serviceRegistry';
import {
  AuthUser,
  FeePaymentClaim,
  MonthlyBill,
  Payment,
  Student,
  VanSettings,
} from '../types/domain';
import { formatDateDisplay, formatINR, formatMonthLabel } from '../utils/formatters';
import { radius, spacing } from '../theme/theme';
import { buildUpiPaymentUri, UpiQrCode } from './UpiQrCode';
import {
  AppButton,
  AppModal,
  ErrorBanner,
  FormField,
  StatusBadge,
  SuccessBanner,
} from './ui';

type StudentPayOption = 'upi' | 'cash';

export function PayBillModal(props: {
  visible: boolean;
  onClose: () => void;
  billingMonth: string;
  student: Student | null;
  bill: MonthlyBill | null;
  vanSettings: VanSettings | null;
  payments: Payment[];
  waitingClaim?: FeePaymentClaim | null;
  rejectedClaim?: FeePaymentClaim | null;
  actor: AuthUser | null;
  onSubmitted: (msg: string) => void;
}) {
  return (
    <AppModal
      visible={props.visible}
      title={`Pay Fees • ${formatMonthLabel(props.billingMonth)}`}
      onClose={props.onClose}
    >
      {props.visible ? (
        <PayBillModalContent
          key={props.bill?.id ?? props.billingMonth}
          onClose={props.onClose}
          billingMonth={props.billingMonth}
          student={props.student}
          bill={props.bill}
          vanSettings={props.vanSettings}
          payments={props.payments}
          waitingClaim={props.waitingClaim}
          rejectedClaim={props.rejectedClaim}
          actor={props.actor}
          onSubmitted={props.onSubmitted}
        />
      ) : null}
    </AppModal>
  );
}

function PayBillModalContent({
  onClose,
  billingMonth,
  student,
  bill,
  vanSettings,
  payments,
  waitingClaim,
  rejectedClaim,
  actor,
  onSubmitted,
}: {
  onClose: () => void;
  billingMonth: string;
  student: Student | null;
  bill: MonthlyBill | null;
  vanSettings: VanSettings | null;
  payments: Payment[];
  waitingClaim?: FeePaymentClaim | null;
  rejectedClaim?: FeePaymentClaim | null;
  actor: AuthUser | null;
  onSubmitted: (msg: string) => void;
}) {
  const { colors } = useTheme();
  const [selectedOption, setSelectedOption] = useState<StudentPayOption>('upi');
  const [claimedAmount, setClaimedAmount] = useState(
    bill ? String(Math.max(0, bill.remainingBalance)) : ''
  );
  const [upiRef, setUpiRef] = useState('');
  const [notes, setNotes] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isPaid = Boolean(bill && bill.remainingBalance <= 0);
  const amountToPay = bill ? Math.max(0, bill.remainingBalance) : student?.monthlyFee ?? 0;

  const handleOpenUpiApp = async () => {
    const upiId = vanSettings?.ownerUpiId?.trim();
    if (!upiId) {
      Alert.alert('UPI Not Configured', 'Owner UPI ID has not been set yet.');
      return;
    }
    const uri = buildUpiPaymentUri({
      upiId,
      payeeName: vanSettings?.ownerName ?? 'Van Owner',
      amount: amountToPay,
      note: `${student?.registerNumber ?? 'Student'} ${formatMonthLabel(billingMonth)} Van Fee`,
    });
    try {
      await Linking.openURL(uri);
    } catch {
      Alert.alert(
        'UPI App Unavailable',
        `Scan the QR code or pay using UPI ID: ${upiId}`
      );
    }
  };

  const handleSendRequest = async () => {
    if (!actor || !student || !bill || busy) return;
    setBusy(true);
    setModalError(null);
    try {
      await getDataService().submitFeePaymentClaim(
        {
          studentId: student.id,
          billId: bill.id,
          claimedAmount: Number(claimedAmount),
          paymentMode: selectedOption,
          upiReference: selectedOption === 'upi' ? upiRef : '',
          notes,
        },
        actor
      );
      const label = selectedOption === 'cash' ? 'Cash payment' : 'GPay payment';
      onSubmitted(
        `${label} request sent to the owner. Your bill will be marked PAID once the owner accepts it.`
      );
      onClose();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to send payment request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      {modalError ? <ErrorBanner message={modalError} /> : null}

      {isPaid && bill ? (
        <View>
          <SuccessBanner
            message={`Fees paid for ${formatMonthLabel(bill.billingMonth)}!`}
          />
          <View
            style={[
              styles.paidSummaryCard,
              { backgroundColor: colors.cardAlt, borderColor: colors.success },
            ]}
          >
            <View style={styles.modalRowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={20} color={colors.success} />
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>
                  Bill Paid This Month
                </Text>
              </View>
              <StatusBadge label="PAID" tone="success" />
            </View>

            <DetailLine label="Billing Month" value={formatMonthLabel(bill.billingMonth)} />
            <DetailLine label="Pickup Stop" value={bill.stopNameSnapshot} />
            <DetailLine label="Total Bill" value={formatINR(bill.totalPayable)} />
            <DetailLine label="Amount Paid" value={formatINR(bill.amountPaid)} tone="success" />
            <DetailLine label="Balance" value={formatINR(0)} tone="success" />
          </View>

          {payments.length > 0 ? (
            <View
              style={[
                styles.receiptBox,
                { backgroundColor: colors.cardAlt, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                Payment Receipt{payments.length > 1 ? 's' : ''}
              </Text>
              {payments.map((p) => (
                <Text key={p.id} style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                  • {p.receiptNumber} • {formatINR(p.amount)} (
                  {p.paymentMode === 'upi' ? 'GPay / UPI' : p.paymentMode.toUpperCase()}) on{' '}
                  {formatDateDisplay(p.paymentDate)}
                  {p.paymentTime ? ` at ${p.paymentTime}` : ''}
                </Text>
              ))}
            </View>
          ) : null}

          <AppButton
            title="Close"
            variant="outline"
            style={{ marginTop: spacing.md }}
            onPress={onClose}
          />
        </View>
      ) : (
        <View>
          {/* Amount To Pay Box */}
          <View
            style={[
              styles.amountBanner,
              {
                backgroundColor: bill ? colors.dangerBg : colors.infoBg,
                borderColor: bill ? colors.danger : colors.secondary,
              },
            ]}
          >
            <Text
              style={{
                color: bill ? colors.danger : colors.secondary,
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              {bill
                ? 'AMOUNT TO BE PAID'
                : `NO BILL GENERATED FOR ${formatMonthLabel(billingMonth).toUpperCase()} YET`}
            </Text>
            <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginTop: 4 }}>
              {formatINR(amountToPay)}
            </Text>
            {bill ? (
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                Total Bill: {formatINR(bill.totalPayable)} • Already Paid:{' '}
                {formatINR(bill.amountPaid)}
              </Text>
            ) : (
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                Monthly fare for your assigned pickup stop. Wait for the owner to generate this
                month&apos;s bill.
              </Text>
            )}
          </View>

          {waitingClaim ? (
            <View
              style={[
                styles.waitingBox,
                { backgroundColor: colors.warningBg, borderColor: colors.warning },
              ]}
            >
              <Text style={{ color: colors.warning, fontSize: 13, fontWeight: '800' }}>
                Waiting Owner Approval
              </Text>
              <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }}>
                Your {waitingClaim.paymentMode === 'cash' ? 'Cash' : 'GPay / UPI'} request of{' '}
                {formatINR(waitingClaim.claimedAmount)}
                {waitingClaim.upiReference ? ` (Ref: ${waitingClaim.upiReference})` : ''} has been
                sent to the owner.
              </Text>
              <AppButton
                title="Close"
                variant="outline"
                style={{ marginTop: spacing.md }}
                onPress={onClose}
              />
            </View>
          ) : bill ? (
            <>
              {rejectedClaim ? (
                <Text
                  style={{
                    color: colors.danger,
                    fontSize: 12,
                    fontWeight: '600',
                    marginTop: spacing.sm,
                  }}
                >
                  Previous request not accepted: {rejectedClaim.rejectionReason}
                </Text>
              ) : null}

              {/* Two Payment Options: GPay vs Cash */}
              <Text style={[styles.sectionLabel, { color: colors.text }]}>
                Choose Payment Option *
              </Text>
              <View style={styles.optionRow}>
                <TouchableOpacity
                  onPress={() => setSelectedOption('upi')}
                  style={[
                    styles.optionBtn,
                    {
                      backgroundColor: selectedOption === 'upi' ? colors.primary : colors.cardAlt,
                      borderColor: selectedOption === 'upi' ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Smartphone
                    size={16}
                    color={selectedOption === 'upi' ? colors.white : colors.text}
                  />
                  <Text
                    style={{
                      color: selectedOption === 'upi' ? colors.white : colors.text,
                      fontSize: 13,
                      fontWeight: '700',
                    }}
                  >
                    Paid by GPay
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setSelectedOption('cash')}
                  style={[
                    styles.optionBtn,
                    {
                      backgroundColor: selectedOption === 'cash' ? colors.primary : colors.cardAlt,
                      borderColor: selectedOption === 'cash' ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Banknote
                    size={16}
                    color={selectedOption === 'cash' ? colors.white : colors.text}
                  />
                  <Text
                    style={{
                      color: selectedOption === 'cash' ? colors.white : colors.text,
                      fontSize: 13,
                      fontWeight: '700',
                    }}
                  >
                    Paid by Cash
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Show UPI ID & QR ONLY when Paid by GPay is selected */}
              {selectedOption === 'upi' ? (
                <View style={{ marginBottom: spacing.md }}>
                  <View
                    style={[
                      styles.upiIdCard,
                      { backgroundColor: colors.cardAlt, borderColor: colors.border },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <QrCode size={16} color={colors.accent} />
                      <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700' }}>
                        OWNER UPI ID
                      </Text>
                    </View>
                    <Text
                      selectable
                      style={{
                        color: colors.primary,
                        fontSize: 16,
                        fontWeight: '800',
                        marginTop: 4,
                      }}
                    >
                      {vanSettings?.ownerUpiId || 'Not configured yet'}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                      Payee: {vanSettings?.ownerName ?? 'Van Owner'}
                    </Text>
                  </View>

                  <View style={{ marginTop: spacing.md, alignItems: 'center' }}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: 13,
                        fontWeight: '700',
                        marginBottom: spacing.sm,
                      }}
                    >
                      Owner QR Code (Scan to Pay)
                    </Text>
                    <UpiQrCode
                      upiId={vanSettings?.ownerUpiId ?? ''}
                      payeeName={vanSettings?.ownerName ?? 'Van Owner'}
                      amount={amountToPay}
                      note={`${student?.registerNumber ?? 'Student'} ${formatMonthLabel(
                        billingMonth
                      )} Van Fee`}
                      size={175}
                    />
                  </View>

                  {vanSettings?.ownerUpiId ? (
                    <AppButton
                      title="Open GPay / UPI App"
                      variant="primary"
                      style={{ marginTop: spacing.md }}
                      icon={<QrCode size={16} color={colors.white} />}
                      onPress={handleOpenUpiApp}
                    />
                  ) : null}
                </View>
              ) : (
                <View
                  style={[
                    styles.cashInfoCard,
                    { backgroundColor: colors.cardAlt, borderColor: colors.border },
                  ]}
                >
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                    Cash Payment Request
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                    Pay {formatINR(amountToPay)} in cash directly to{' '}
                    {vanSettings?.ownerName ?? 'the van owner'} and send this bill request. Once
                    the owner receives the cash and accepts it, your bill will be marked paid.
                  </Text>
                </View>
              )}

              <FormField
                label="Amount Paid (₹)"
                value={claimedAmount}
                onChangeText={setClaimedAmount}
                keyboardType="numeric"
                required
              />

              {selectedOption === 'upi' ? (
                <FormField
                  label="GPay / UPI Transaction ID"
                  value={upiRef}
                  onChangeText={setUpiRef}
                  placeholder="e.g. GPAY4198223109"
                  required
                />
              ) : null}

              <FormField
                label="Notes (Optional)"
                value={notes}
                onChangeText={setNotes}
                placeholder={
                  selectedOption === 'cash'
                    ? 'e.g. Handed over cash at pickup stop'
                    : 'Any message for the van owner'
                }
              />

              <AppButton
                title={
                  selectedOption === 'cash'
                    ? 'Send Cash Request to Owner'
                    : 'I Paid via GPay — Send Request'
                }
                variant="accent"
                loading={busy}
                icon={<Send size={16} color={colors.white} />}
                onPress={handleSendRequest}
              />
            </>
          ) : (
            <AppButton
              title="Close"
              variant="outline"
              style={{ marginTop: spacing.md }}
              onPress={onClose}
            />
          )}
        </View>
      )}
    </View>
  );
}

function DetailLine({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'success';
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.detailRow, { borderTopColor: colors.border }]}>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text
        style={{
          color: tone === 'success' ? colors.success : colors.text,
          fontSize: 13,
          fontWeight: tone === 'success' ? '800' : '700',
        }}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  paidSummaryCard: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  modalRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  receiptBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  amountBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  waitingBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.md,
    marginBottom: 8,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.md,
  },
  optionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  upiIdCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  cashInfoCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
});
