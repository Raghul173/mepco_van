import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Download, Mail, Receipt, X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { Payment, Student, VanSettings } from '../types/domain';
import { buildPaymentReceiptHtml, exportHtmlAsPdfAndShare } from '../utils/exportHelpers';
import { formatDateDisplay, formatINR, formatMonthLabel } from '../utils/formatters';
import { radius, spacing } from '../theme/theme';
import { AppModal, StatusBadge } from './ui';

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

  const studentName = student?.fullName ?? payment.studentId;

  return (
    <AppModal visible={visible} title="Receipt Detail" onClose={onClose}>
      {/* Top Invoice-Style Summary */}
      <View style={styles.heroHeader}>
        <View style={styles.idRow}>
          <Receipt size={15} color={colors.textMuted} />
          <Text style={[styles.receiptNo, { color: colors.textMuted }]}>
            {payment.receiptNumber}
          </Text>
          <StatusBadge
            label={payment.status === 'completed' ? 'Paid' : 'Reversed'}
            tone={payment.status === 'completed' ? 'success' : 'danger'}
          />
        </View>

        <Text style={[styles.amountText, { color: colors.text }]}>
          {formatINR(payment.amount)}
        </Text>

        <View style={styles.dateGrid}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateLbl, { color: colors.textMuted }]}>Payment Date</Text>
            <Text style={[styles.dateVal, { color: colors.text }]}>
              {formatDateDisplay(payment.paymentDate)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateLbl, { color: colors.textMuted }]}>Payment Time</Text>
            <Text style={[styles.dateVal, { color: colors.text }]}>
              {payment.paymentTime || '-'}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.dashedDivider, { borderColor: colors.border }]} />

      {/* Billed To Inset Card */}
      <View
        style={[
          styles.insetCard,
          {
            backgroundColor: isDark ? colors.cardAlt : '#F8FBFF',
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.insetHead, { color: colors.text }]}>Billed to</Text>
        <View style={styles.billedRow}>
          <View
            style={[
              styles.avatarCircle,
              { backgroundColor: isDark ? colors.card : '#E0F2FE' },
            ]}
          >
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {getInitials(studentName)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.billedName, { color: colors.text }]}>{studentName}</Text>
            <View style={styles.billedMetaRow}>
              <Mail size={12} color={colors.secondary} />
              <Text style={[styles.billedMeta, { color: colors.textMuted }]} numberOfLines={1}>
                {student?.department ?? settings?.vanName ?? 'College Van'}
                {student?.email ? ` • ${student.email}` : ''}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Item / Payment Details Card */}
      <View
        style={[
          styles.insetCard,
          {
            backgroundColor: isDark ? colors.cardAlt : '#F8FBFF',
            borderColor: colors.border,
            marginTop: spacing.md,
          },
        ]}
      >
        <Text style={[styles.insetHead, { color: colors.text }]}>Payment Details</Text>
        <View style={[styles.tableHead, { borderBottomColor: colors.border }]}>
          <Text style={[styles.thText, { color: colors.textMuted }]}>Description</Text>
          <Text style={[styles.thText, { color: colors.textMuted }]}>Value</Text>
        </View>

        <DetailRow label="Billing Month" value={formatMonthLabel(payment.billingMonth)} />
        <DetailRow label="Payment Mode" value={modeLabel} />
        {payment.upiReference ? (
          <DetailRow label="Reference ID" value={payment.upiReference} />
        ) : null}
        <DetailRow label="Recorded By" value={payment.recordedBy} />
        <DetailRow label="Remarks" value={payment.remarks || '-'} />

        <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Total Paid</Text>
          <Text style={[styles.totalVal, { color: colors.primary }]}>
            {formatINR(payment.amount)}
          </Text>
        </View>
      </View>

      {/* Two Bottom Pill Buttons */}
      <View style={styles.bottomBtns}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onClose}
          style={[
            styles.pillOutlineBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <X size={16} color={colors.text} />
          <Text style={[styles.pillOutlineText, { color: colors.text }]}>Close</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={exporting}
          onPress={() => void handleDownloadPdf()}
          style={[
            styles.pillPrimaryBtn,
            { backgroundColor: colors.secondary, opacity: exporting ? 0.7 : 1 },
          ]}
        >
          {exporting ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Download size={16} color={colors.white} />
              <Text style={styles.pillPrimaryText}>Download PDF</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </AppModal>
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
  heroHeader: {
    paddingHorizontal: 2,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  receiptNo: {
    fontSize: 13,
    fontWeight: '700',
  },
  amountText: {
    fontSize: 34,
    fontWeight: '900',
    marginTop: 8,
    letterSpacing: -0.5,
  },
  dateGrid: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
  },
  dateLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  dateVal: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 3,
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: spacing.lg,
  },
  insetCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  insetHead: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 10,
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
    marginTop: 3,
  },
  billedMeta: {
    fontSize: 12,
    flexShrink: 1,
  },
  tableHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 6,
    marginBottom: 6,
    borderBottomWidth: 1,
  },
  thText: {
    fontSize: 11,
    fontWeight: '700',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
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
    fontSize: 15,
    fontWeight: '800',
  },
  totalVal: {
    fontSize: 17,
    fontWeight: '900',
  },
  bottomBtns: {
    flexDirection: 'row',
    gap: 12,
    marginTop: spacing.xl,
  },
  pillOutlineBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pillOutlineText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pillPrimaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pillPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
