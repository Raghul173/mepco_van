import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Bus, Download, Printer } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { MonthlyBill, Student, VanSettings } from '../types/domain';
import {
  buildMonthlyBusBillHtml,
  exportHtmlAsPdfAndShare,
  printHtmlAsPdf,
} from '../utils/exportHelpers';
import { formatDateDisplay, formatINR, formatMonthLabel, getTodayIsoDate } from '../utils/formatters';
import { radius, spacing } from '../theme/theme';
import { AppModal, StatusBadge } from './ui';

export function BusBillModal({
  visible,
  billingMonth,
  bills,
  students,
  settings,
  summaryNote,
  onClose,
}: {
  visible: boolean;
  billingMonth: string;
  bills: MonthlyBill[];
  students: Student[];
  settings: VanSettings | null;
  summaryNote?: string | null;
  onClose: () => void;
}) {
  const { colors, isDark } = useTheme();
  const [busyMode, setBusyMode] = useState<'print' | 'share' | null>(null);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const monthBills = useMemo(
    () =>
      bills.filter(
        (b) => b.billingMonth === billingMonth && (studentMap.has(b.studentId) || b.amountPaid > 0)
      ),
    [bills, billingMonth, studentMap]
  );

  const totals = useMemo(() => {
    return monthBills.reduce(
      (acc, b) => ({
        payable: acc.payable + b.totalPayable,
        paid: acc.paid + b.amountPaid,
        balance: acc.balance + Math.max(0, b.remainingBalance),
      }),
      { payable: 0, paid: 0, balance: 0 }
    );
  }, [monthBills]);

  const getHtml = () => {
    if (!settings) return null;
    return buildMonthlyBusBillHtml(billingMonth, monthBills, students, settings);
  };

  const handleViewPrintPdf = async () => {
    const html = getHtml();
    if (!html) return;
    setBusyMode('print');
    try {
      await printHtmlAsPdf(html);
    } catch (err) {
      Alert.alert(
        'PDF Preview',
        err instanceof Error ? err.message : 'Unable to open PDF viewer on this device.'
      );
    } finally {
      setBusyMode(null);
    }
  };

  const handleDownloadSharePdf = async () => {
    const html = getHtml();
    if (!html) return;
    setBusyMode('share');
    try {
      await exportHtmlAsPdfAndShare(
        html,
        `Bus Bill ${formatMonthLabel(billingMonth)}`
      );
    } catch (err) {
      Alert.alert(
        'PDF Export',
        err instanceof Error ? err.message : 'Unable to export Bus Bill PDF.'
      );
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <AppModal
      visible={visible}
      title={`Bus Bill PDF • ${formatMonthLabel(billingMonth)}`}
      onClose={onClose}
    >
      {summaryNote ? (
        <View
          style={[
            styles.noteBanner,
            { backgroundColor: colors.successBg, borderColor: colors.success },
          ]}
        >
          <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700' }}>
            {summaryNote}
          </Text>
        </View>
      ) : null}

      {/* Paper-style Bus Bill Preview */}
      <View
        style={[
          styles.paperSheet,
          {
            backgroundColor: isDark ? colors.cardAlt : '#FFFFFF',
            borderColor: colors.primary,
          },
        ]}
      >
        {/* Top Bus Header */}
        <View style={styles.paperHeader}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Bus size={17} color={colors.primary} />
              <Text style={[styles.vanHeading, { color: colors.primary }]}>
                {settings?.vanName ?? 'College Van'}
              </Text>
            </View>
            <Text style={[styles.vanMeta, { color: colors.textMuted }]}>
              Vehicle: {settings?.vehicleNumber ?? '-'} • Owner: {settings?.ownerName ?? '-'}
            </Text>
            <Text style={[styles.vanMeta, { color: colors.textMuted }]}>
              Ph: {settings?.ownerPhone ?? '-'}
              {settings?.ownerUpiId ? ` • UPI: ${settings.ownerUpiId}` : ''}
            </Text>
          </View>
          <StatusBadge label={formatMonthLabel(billingMonth)} tone="info" />
        </View>

        <View style={[styles.dashedLine, { borderColor: colors.border }]} />

        {/* Big Bill Summary */}
        <Text style={[styles.bigLbl, { color: colors.textMuted }]}>
          MONTHLY BUS BILL STATEMENT ({monthBills.length} STUDENTS)
        </Text>
        <Text style={[styles.bigAmount, { color: colors.text }]}>
          {formatINR(totals.payable)}
        </Text>

        <View style={styles.summaryRow}>
          <View
            style={[
              styles.sumPill,
              { backgroundColor: isDark ? colors.card : '#F0F9FF', borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sumLbl, { color: colors.textMuted }]}>Collected</Text>
            <Text style={[styles.sumVal, { color: colors.primary }]}>
              {formatINR(totals.paid)}
            </Text>
          </View>
          <View
            style={[
              styles.sumPill,
              {
                backgroundColor: isDark ? colors.card : '#E0F2FE',
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.sumLbl, { color: colors.textMuted }]}>Balance</Text>
            <Text
              style={[
                styles.sumVal,
                { color: colors.primary },
              ]}
            >
              {formatINR(totals.balance)}
            </Text>
          </View>
        </View>

        <View style={[styles.dashedLine, { borderColor: colors.border }]} />

        {/* Itemized Student Bus Bill Table */}
        <View style={[styles.tableHead, { borderBottomColor: colors.border }]}>
          <Text style={[styles.th, { color: colors.textMuted, flex: 1.5 }]}>Student / Stop</Text>
          <Text style={[styles.th, { color: colors.textMuted, textAlign: 'right' }]}>Bill</Text>
          <Text style={[styles.th, { color: colors.textMuted, width: 66, textAlign: 'right' }]}>
            Status
          </Text>
        </View>

        {monthBills.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 12, paddingVertical: 14, textAlign: 'center' }}>
            No bus bills generated for this month yet.
          </Text>
        ) : (
          monthBills.map((b, idx) => {
            const stu = studentMap.get(b.studentId);
            const isPaid = b.remainingBalance <= 0;
            return (
              <View
                key={b.id}
                style={[
                  styles.tableRow,
                  {
                    borderBottomColor: colors.border,
                    borderBottomWidth: idx === monthBills.length - 1 ? 0 : 1,
                  },
                ]}
              >
                <View style={{ flex: 1.5, paddingRight: 6 }}>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                    {idx + 1}. {stu?.fullName ?? 'Former Student'}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    {b.stopNameSnapshot}
                    {b.carryForwardAmount > 0
                      ? ` • Prev: ${formatINR(b.carryForwardAmount)}`
                      : ''}
                  </Text>
                </View>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: 13,
                    fontWeight: '800',
                    textAlign: 'right',
                    marginRight: 8,
                  }}
                >
                  {formatINR(b.totalPayable)}
                </Text>
                <View style={{ width: 66, alignItems: 'flex-end' }}>
                  <StatusBadge
                    label={isPaid ? 'PAID' : 'PENDING'}
                    tone={isPaid ? 'success' : 'danger'}
                  />
                </View>
              </View>
            );
          })
        )}

        <View style={[styles.paperFooter, { borderTopColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, fontSize: 10 }}>
            College Van • Bus Fee Bill
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 10 }}>
            Date: {formatDateDisplay(getTodayIsoDate())}
          </Text>
        </View>
      </View>

      {/* PDF View/Print & Download Actions */}
      <View style={styles.pdfBtns}>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={busyMode !== null || monthBills.length === 0}
          onPress={() => void handleViewPrintPdf()}
          style={[
            styles.pillOutlineBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.primary,
              opacity: monthBills.length === 0 ? 0.5 : 1,
            },
          ]}
        >
          {busyMode === 'print' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <>
              <Printer size={16} color={colors.primary} />
              <Text style={[styles.pillOutlineText, { color: colors.primary }]}>
                View / Print PDF
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={busyMode !== null || monthBills.length === 0}
          onPress={() => void handleDownloadSharePdf()}
          style={[
            styles.pillPrimaryBtn,
            {
              backgroundColor: colors.primary,
              opacity: monthBills.length === 0 ? 0.5 : 1,
            },
          ]}
        >
          {busyMode === 'share' ? (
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

const styles = StyleSheet.create({
  noteBanner: {
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  paperSheet: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
  },
  paperHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  vanHeading: {
    fontSize: 16,
    fontWeight: '800',
  },
  vanMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  dashedLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 12,
  },
  bigLbl: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bigAmount: {
    fontSize: 28,
    fontWeight: '900',
    marginTop: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  sumPill: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 10,
  },
  sumLbl: {
    fontSize: 11,
    fontWeight: '600',
  },
  sumVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  tableHead: {
    flexDirection: 'row',
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  th: {
    fontSize: 11,
    fontWeight: '700',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  paperFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  pdfBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.lg,
  },
  pillOutlineBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  pillOutlineText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pillPrimaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  pillPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
