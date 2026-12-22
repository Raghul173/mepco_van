import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Bus, Download, Printer } from 'lucide-react-native';
import { CenterBlurCardModal } from './CenterBlurCardModal';
import { CenterCardHeader, PillActionButton } from './GlassUI';
import { StatusBadge } from './ui';
import { useTheme } from '../context/ThemeContext';
import { MonthlyBill, Student, VanSettings } from '../types/domain';
import {
  buildMonthlyBusBillHtml,
  exportHtmlAsPdfAndShare,
  printHtmlAsPdf,
} from '../utils/exportHelpers';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  getTodayIsoDate,
} from '../utils/formatters';
import { spacing } from '../theme/theme';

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
        (b) =>
          b.billingMonth === billingMonth &&
          (studentMap.has(b.studentId) || b.amountPaid > 0)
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

  const glassCardBg = isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(255, 255, 255, 0.68)';
  const glassCardBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.92)';
  const dividerColor = isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(15, 23, 42, 0.08)';

  return (
    <CenterBlurCardModal
      visible={visible}
      onClose={onClose}
      maxWidth={410}
      maxHeightRatio={0.86}
    >
      <CenterCardHeader
        icon={<Bus size={18} color={colors.primary} strokeWidth={2.1} />}
        title="Bus Bill Statement"
        subtitle={`${formatMonthLabel(billingMonth)} • ${monthBills.length} student(s)`}
        onClose={onClose}
      />

      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={styles.scrollContent}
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

        {/* Frosted Van & Totals Summary */}
        <View
          style={[
            styles.glassCard,
            { backgroundColor: glassCardBg, borderColor: glassCardBorder },
          ]}
        >
          <View style={styles.vanTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vanHeading, { color: colors.primary }]}>
                {settings?.vanName ?? 'College Van'}
              </Text>
              <Text style={[styles.vanMeta, { color: colors.textMuted }]}>
                {settings?.vehicleNumber ?? '-'} • {settings?.ownerName ?? '-'}
              </Text>
              <Text style={[styles.vanMeta, { color: colors.textMuted }]}>
                Ph: {settings?.ownerPhone ?? '-'}
                {settings?.ownerUpiId ? ` • UPI: ${settings.ownerUpiId}` : ''}
              </Text>
            </View>
            <StatusBadge label={formatMonthLabel(billingMonth)} tone="info" />
          </View>

          <View style={[styles.statsRow, { borderTopColor: dividerColor }]}>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: colors.text }]}>
                {formatINR(totals.payable)}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                Total Bill
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: dividerColor }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: colors.success }]}>
                {formatINR(totals.paid)}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                Collected
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: dividerColor }]} />
            <View style={styles.statCol}>
              <Text
                style={[
                  styles.statVal,
                  { color: totals.balance > 0 ? colors.danger : colors.primary },
                ]}
              >
                {formatINR(totals.balance)}
              </Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                Balance
              </Text>
            </View>
          </View>
        </View>

        {/* Itemized Student Bus Bill Table */}
        <View
          style={[
            styles.glassCard,
            {
              backgroundColor: glassCardBg,
              borderColor: glassCardBorder,
              marginTop: spacing.md,
            },
          ]}
        >
          <View style={[styles.tableHead, { borderBottomColor: dividerColor }]}>
            <Text style={[styles.th, { color: colors.textMuted, flex: 1.5 }]}>
              Student / Stop
            </Text>
            <Text style={[styles.th, { color: colors.textMuted, textAlign: 'right' }]}>
              Bill
            </Text>
            <Text
              style={[
                styles.th,
                { color: colors.textMuted, width: 68, textAlign: 'right' },
              ]}
            >
              Status
            </Text>
          </View>

          {monthBills.length === 0 ? (
            <Text
              style={{
                color: colors.textMuted,
                fontSize: 12.5,
                paddingVertical: 14,
                textAlign: 'center',
              }}
            >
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
                      borderBottomColor: dividerColor,
                      borderBottomWidth: idx === monthBills.length - 1 ? 0 : 1,
                    },
                  ]}
                >
                  <View style={{ flex: 1.5, paddingRight: 6 }}>
                    <Text
                      style={{ color: colors.text, fontSize: 12.5, fontWeight: '700' }}
                    >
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
                  <View style={{ width: 68, alignItems: 'flex-end' }}>
                    <StatusBadge
                      label={isPaid ? 'PAID' : 'PENDING'}
                      tone={isPaid ? 'success' : 'danger'}
                    />
                  </View>
                </View>
              );
            })
          )}

          <View style={[styles.paperFooter, { borderTopColor: dividerColor }]}>
            <Text style={{ color: colors.textMuted, fontSize: 10.5 }}>
              College Van • Bus Fee Bill
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 10.5 }}>
              Date: {formatDateDisplay(getTodayIsoDate())}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* PDF View/Print & Download Actions */}
      <View style={styles.pdfBtns}>
        <PillActionButton
          title="View / Print"
          variant="glass"
          disabled={busyMode !== null || monthBills.length === 0}
          loading={busyMode === 'print'}
          icon={<Printer size={15} color={colors.text} />}
          onPress={() => void handleViewPrintPdf()}
          style={{ flex: 1 }}
        />
        <PillActionButton
          title="Download PDF"
          variant="primary"
          disabled={busyMode !== null || monthBills.length === 0}
          loading={busyMode === 'share'}
          icon={<Download size={15} color="#FFFFFF" />}
          onPress={() => void handleDownloadSharePdf()}
          style={{ flex: 1.15 }}
        />
      </View>
    </CenterBlurCardModal>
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
  noteBanner: {
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  glassCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  vanTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  vanHeading: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  vanMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  statLbl: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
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
    paddingVertical: 8.5,
  },
  paperFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  pdfBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    flexShrink: 0,
  },
});
