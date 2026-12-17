import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Download, Receipt } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { Payment, Student, VanSettings } from '../types/domain';
import { buildPaymentReceiptHtml, exportHtmlAsPdfAndShare } from '../utils/exportHelpers';
import { formatDateDisplay, formatINR, formatMonthLabel } from '../utils/formatters';
import { spacing } from '../theme/theme';
import { AppButton, AppModal, StatusBadge } from './ui';

export function ReceiptModal({
  visible,
  payment,
  student,
  settings,
  onClose,
}: {
  visible: boolean;
  payment: Payment | null;
  student?: Student;
  settings: VanSettings | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [exporting, setExporting] = useState(false);

  if (!payment) return null;

  const modeLabel =
    payment.paymentMode === 'upi'
      ? 'GPay / UPI'
      : payment.paymentMode === 'bank_transfer'
      ? 'Bank Transfer'
      : payment.paymentMode === 'cash'
      ? 'Cash'
      : 'Other';

  const handleDownloadPdf = async () => {
    if (!settings) return;
    setExporting(true);
    try {
      const html = buildPaymentReceiptHtml(payment, student, settings);
      await exportHtmlAsPdfAndShare(html, `Receipt ${payment.receiptNumber}`);
    } catch (err) {
      Alert.alert(
        'Receipt Export',
        err instanceof Error ? err.message : 'Unable to export PDF receipt on this device.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppModal visible={visible} title="Manual Payment Receipt" onClose={onClose}>
      <View
        style={[
          styles.receiptBox,
          { backgroundColor: colors.cardAlt, borderColor: colors.border },
        ]}
      >
        <View style={styles.topRow}>
          <View style={styles.iconRow}>
            <Receipt size={20} color={colors.primary} />
            <Text style={[styles.receiptNo, { color: colors.text }]}>
              {payment.receiptNumber}
            </Text>
          </View>
          <StatusBadge
            label={payment.status === 'completed' ? 'PAID' : 'REVERSED'}
            tone={payment.status === 'completed' ? 'success' : 'danger'}
          />
        </View>

        <Text style={[styles.amountText, { color: colors.primary }]}>
          {formatINR(payment.amount)}
        </Text>
        <Text style={[styles.subText, { color: colors.textMuted }]}>
          {settings?.vanName ?? 'College Van'} • {formatMonthLabel(payment.billingMonth)}
        </Text>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Row label="Student" value={student?.fullName ?? payment.studentId} />
        <Row label="Register No" value={student?.registerNumber ?? '-'} />
        <Row
          label="Payment Date & Time"
          value={
            payment.paymentTime
              ? `${formatDateDisplay(payment.paymentDate)}, ${payment.paymentTime}`
              : formatDateDisplay(payment.paymentDate)
          }
        />
        <Row label="Payment Mode" value={modeLabel} />
        {payment.upiReference ? <Row label="Reference ID" value={payment.upiReference} /> : null}
        <Row label="Recorded By" value={payment.recordedBy} />
        <Row label="Remarks" value={payment.remarks || '-'} />
      </View>

      <View style={styles.actions}>
        <AppButton
          title="Download / Share PDF Receipt"
          variant="secondary"
          loading={exporting}
          icon={<Download size={16} color={colors.white} />}
          onPress={handleDownloadPdf}
        />
        <AppButton title="Close" variant="outline" onPress={onClose} />
      </View>
    </AppModal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  receiptBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  receiptNo: {
    fontSize: 15,
    fontWeight: '700',
  },
  amountText: {
    fontSize: 28,
    fontWeight: '800',
  },
  subText: {
    fontSize: 13,
    marginTop: 2,
  },
  divider: {
    height: 1,
    marginVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    gap: 12,
  },
  rowLabel: {
    fontSize: 13,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  actions: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
});
