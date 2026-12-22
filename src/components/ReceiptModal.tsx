import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Download, Mail, Receipt, X } from 'lucide-react-native';
import { CenterBlurCardModal } from './CenterBlurCardModal';
import { CenterCardHeader, PillActionButton } from './GlassUI';
import { StatusBadge } from './ui';
import { useTheme } from '../context/ThemeContext';
import { Payment, Student, VanSettings } from '../types/domain';
import { buildPaymentReceiptHtml, exportHtmlAsPdfAndShare } from '../utils/exportHelpers';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  formatPaymentMode,
} from '../utils/formatters';
import { spacing } from '../theme/theme';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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
  const { colors, isDark } = useTheme();
  const [exporting, setExporting] = useState(false);
  const [cachedPayment, setCachedPayment] = useState<Payment | null>(payment);

  if (payment && payment !== cachedPayment) {
    setCachedPayment(payment);
  }

  const activePayment = payment ?? cachedPayment;
  if (!activePayment) return null;

  const modeLabel = formatPaymentMode(activePayment.paymentMode);
  const studentName = student?.fullName ?? activePayment.studentId;

  const handleDownloadPdf = async () => {
    if (!settings) return;
    setExporting(true);
    try {
      const html = buildPaymentReceiptHtml(activePayment, student, settings);
      await exportHtmlAsPdfAndShare(html, `Receipt ${activePayment.receiptNumber}`);
    } catch (err) {
      Alert.alert(
        'Receipt Export',
        err instanceof Error ? err.message : 'Unable to export PDF receipt on this device.'
      );
    } finally {
      setExporting(false);
    }
  };

  const glassCardBg = isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(255, 255, 255, 0.64)';
  const glassCardBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.9)';
  const dividerColor = isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(15, 23, 42, 0.08)';

  return (
    <CenterBlurCardModal
      visible={visible && !!payment}
      onClose={onClose}
      maxWidth={390}
      maxHeightRatio={0.86}
    >
      <CenterCardHeader
        icon={<Receipt size={18} color={colors.primary} strokeWidth={2.1} />}
        title="Payment Receipt"
        subtitle={activePayment.receiptNumber}
        onClose={onClose}
      />

      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Amount + Status */}
        <View style={styles.heroRow}>
          <View>
            <Text style={[styles.amountText, { color: colors.text }]}>
              {formatINR(activePayment.amount)}
            </Text>
            <Text style={[styles.dateSub, { color: colors.textMuted }]}>
              {formatDateDisplay(activePayment.paymentDate)}
              {activePayment.paymentTime ? ` • ${activePayment.paymentTime}` : ''}
            </Text>
          </View>
          <StatusBadge
            label={activePayment.status === 'completed' ? 'Paid' : 'Reversed'}
            tone={activePayment.status === 'completed' ? 'success' : 'danger'}
          />
        </View>

        {/* Billed To Glass Card */}
        <View
          style={[
            styles.glassSection,
            { backgroundColor: glassCardBg, borderColor: glassCardBorder },
          ]}
        >
          <Text style={[styles.sectionMicro, { color: colors.textMuted }]}>
            BILLED TO
          </Text>
          <View style={styles.billedRow}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: isDark ? 'rgba(14, 165, 233, 0.22)' : '#DDF1FE' },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.primary }]}>
                {getInitials(studentName)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.billedName, { color: colors.text }]}>
                {studentName}
              </Text>
              <View style={styles.billedMetaRow}>
                <Mail size={12} color={colors.secondary} />
                <Text
                  style={[styles.billedMeta, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {student?.department ?? settings?.vanName ?? 'College Van'}
                  {student?.email ? ` • ${student.email}` : ''}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Payment Breakdown Glass Card */}
        <View
          style={[
            styles.glassSection,
            {
              backgroundColor: glassCardBg,
              borderColor: glassCardBorder,
              marginTop: spacing.md,
            },
          ]}
        >
          <Text style={[styles.sectionMicro, { color: colors.textMuted }]}>
            PAYMENT DETAILS
          </Text>
          <DetailRow
            label="Billing Month"
            value={formatMonthLabel(activePayment.billingMonth)}
          />
          <DetailRow label="Payment Mode" value={modeLabel} />
          {activePayment.upiReference ? (
            <DetailRow label="Reference ID" value={activePayment.upiReference} />
          ) : null}
          <DetailRow label="Recorded By" value={activePayment.recordedBy} />
          <DetailRow label="Remarks" value={activePayment.remarks || '-'} />

          <View style={[styles.totalRow, { borderTopColor: dividerColor }]}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>
              Total Paid
            </Text>
            <Text style={[styles.totalVal, { color: colors.primary }]}>
              {formatINR(activePayment.amount)}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Pill Actions */}
      <View style={styles.bottomBtns}>
        <PillActionButton
          title="Close"
          variant="glass"
          icon={<X size={15} color={colors.text} />}
          onPress={onClose}
          style={{ flex: 1 }}
        />
        <PillActionButton
          title="Download PDF"
          variant="primary"
          loading={exporting}
          icon={<Download size={15} color="#FFFFFF" />}
          onPress={() => void handleDownloadPdf()}
          style={{ flex: 1.3 }}
        />
      </View>
    </CenterBlurCardModal>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 4,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  amountText: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  dateSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  glassSection: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  sectionMicro: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  billedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
  billedName: {
    fontSize: 15,
    fontWeight: '700',
  },
  billedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  billedMeta: {
    fontSize: 12,
    flexShrink: 1,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5.5,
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
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  totalVal: {
    fontSize: 17,
    fontWeight: '800',
  },
  bottomBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    flexShrink: 0,
  },
});
