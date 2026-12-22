import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Download, FileSpreadsheet } from 'lucide-react-native';
import { PillInput } from '../../components/GlassUI';
import {
  AppCard,
  ErrorBanner,
  FilterChips,
  LoadingSkeleton,
  StatusBadge,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import {
  buildReportTableHtml,
  exportCsvAndShare,
  exportExcelAndShare,
  exportHtmlAsPdfAndShare,
} from '../../utils/exportHelpers';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  formatPaymentMode,
  getCurrentBillingMonth,
  getPreviousBillingMonth,
} from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

type ReportType =
  | 'monthly_collection'
  | 'student_history'
  | 'pending'
  | 'stop_wise'
  | 'revenue_summary';

export function ReportsScreen() {
  const { colors } = useTheme();
  const { refreshVersion } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reportType, setReportType] = useState<ReportType>('monthly_collection');

  const { data, loading, error, reload: load } = useAsyncData(async () => {
    const svc = getDataService();
    const [students, stops, bills, payments] = await Promise.all([
      svc.getStudents(),
      svc.getPickupStops(),
      svc.getMonthlyBills(),
      svc.getPayments(),
    ]);
    return { students, stops, bills, payments };
  }, [refreshVersion]);

  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const stops = useMemo(() => data?.stops ?? [], [data?.stops]);
  const bills = useMemo(() => data?.bills ?? [], [data?.bills]);
  const payments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const [exportBusy, setExportBusy] = useState(false);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  const monthOptions = useMemo(() => {
    const prev = getPreviousBillingMonth(currentMonth);
    const set = new Set<string>([prev, currentMonth, ...bills.map((b) => b.billingMonth)]);
    return [
      { value: 'all', label: 'All Months' },
      ...Array.from(set)
        .sort((a, b) => b.localeCompare(a))
        .map((m) => ({ value: m, label: formatMonthLabel(m) })),
    ];
  }, [bills, currentMonth]);

  const totalOutstandingAll = useMemo(
    () =>
      bills
        .filter((b) => studentMap.has(b.studentId))
        .reduce((sum, b) => sum + Math.max(0, b.remainingBalance), 0),
    [bills, studentMap]
  );

  const reportData = useMemo(() => {
    const cleanFrom = fromDate.trim();
    const cleanTo = toDate.trim();
    const mBills = bills.filter((b) => {
      const genDate = b.generatedAt.slice(0, 10);
      if (selectedMonth !== 'all' && b.billingMonth !== selectedMonth) return false;
      if (cleanFrom && genDate < cleanFrom) return false;
      if (cleanTo && genDate > cleanTo) return false;
      return true;
    });
    const mPayments = payments.filter((p) => {
      if (selectedMonth !== 'all' && p.billingMonth !== selectedMonth) return false;
      if (cleanFrom && p.paymentDate < cleanFrom) return false;
      if (cleanTo && p.paymentDate > cleanTo) return false;
      return true;
    });

    switch (reportType) {
      case 'monthly_collection': {
        const completed = mPayments.filter((p) => p.status === 'completed');
        const total = completed.reduce((s, p) => s + p.amount, 0);
        return {
          title: 'Monthly Collection Report',
          summary: `Total Collected: ${formatINR(total)} across ${completed.length} payment(s)`,
          headers: ['Receipt', 'Student', 'Month', 'Mode', 'Date', 'Amount'],
          rows: completed.map((p) => [
            p.receiptNumber,
            studentMap.get(p.studentId)?.fullName ?? 'Former Student',
            formatMonthLabel(p.billingMonth),
            formatPaymentMode(p.paymentMode),
            formatDateDisplay(p.paymentDate),
            formatINR(p.amount),
          ]),
        };
      }
      case 'student_history': {
        return {
          title: 'Student-Wise Payment Summary',
          summary: `${students.length} students • Total Outstanding: ${formatINR(
            totalOutstandingAll
          )}`,
          headers: ['Student', 'Department', 'Stop', 'Total Paid', 'Pending'],
          rows: students.map((st) => {
            const paid = payments
              .filter((p) => p.studentId === st.id && p.status === 'completed')
              .reduce((s, p) => s + p.amount, 0);
            const due = bills
              .filter((b) => b.studentId === st.id)
              .reduce((s, b) => s + Math.max(0, b.remainingBalance), 0);
            return [
              st.fullName,
              st.department,
              st.pickupStopId ? stopMap.get(st.pickupStopId)?.name ?? '-' : 'Unassigned',
              formatINR(paid),
              formatINR(due),
            ];
          }),
        };
      }
      case 'pending': {
        const pending = mBills.filter(
          (b) => b.remainingBalance > 0 && studentMap.has(b.studentId)
        );
        const sum = pending.reduce((s, b) => s + b.remainingBalance, 0);
        return {
          title: 'Pending Payment Report',
          summary: `${pending.length} pending bill(s) • Balance: ${formatINR(sum)}`,
          headers: ['Student', 'Month', 'Payable', 'Paid', 'Balance', 'Status'],
          rows: pending.map((b) => [
            studentMap.get(b.studentId)?.fullName ?? 'Former Student',
            formatMonthLabel(b.billingMonth),
            formatINR(b.totalPayable),
            formatINR(b.amountPaid),
            formatINR(b.remainingBalance),
            b.remainingBalance > 0 ? 'PENDING' : 'PAID',
          ]),
        };
      }
      case 'stop_wise': {
        return {
          title: 'Stop-Wise Student Report',
          summary: `${stops.length} pickup stops configured`,
          headers: ['Stop Name', 'Pickup Time', 'Fee/Mo', 'Students'],
          rows: stops.map((stop) => {
            const cnt = students.filter(
              (s) => s.pickupStopId === stop.id && s.membershipStatus === 'active'
            ).length;
            return [
              stop.name,
              stop.pickupTime,
              formatINR(stop.monthlyFee),
              String(cnt),
            ];
          }),
        };
      }
      case 'revenue_summary': {
        const months = Array.from(new Set(bills.map((b) => b.billingMonth))).sort((a, b) =>
          b.localeCompare(a)
        );
        return {
          title: 'Monthly Revenue Summary',
          summary: `Total Outstanding Across All Months: ${formatINR(totalOutstandingAll)}`,
          headers: ['Month', 'Total Billed', 'Collected', 'Outstanding'],
          rows: months.map((m) => {
            const mb = bills.filter((b) => b.billingMonth === m);
            const billed = mb.reduce((s, b) => s + b.totalPayable, 0);
            const collected = payments
              .filter((p) => p.billingMonth === m && p.status === 'completed')
              .reduce((s, p) => s + p.amount, 0);
            const out = mb.reduce((s, b) => s + b.remainingBalance, 0);
            return [
              formatMonthLabel(m),
              formatINR(billed),
              formatINR(collected),
              formatINR(out),
            ];
          }),
        };
      }
    }
  }, [
    bills,
    fromDate,
    payments,
    reportType,
    selectedMonth,
    stops,
    studentMap,
    stopMap,
    students,
    toDate,
    totalOutstandingAll,
  ]);

  const handleExportPdf = async () => {
    setExportBusy(true);
    try {
      const html = buildReportTableHtml(
        reportData.title,
        reportData.summary,
        reportData.headers,
        reportData.rows
      );
      await exportHtmlAsPdfAndShare(html, reportData.title);
    } catch (err) {
      Alert.alert(
        'PDF Export',
        err instanceof Error ? err.message : 'Unable to export PDF report.'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setExportBusy(true);
    try {
      const filename = `${reportType}-${selectedMonth}.csv`;
      await exportCsvAndShare(filename, reportData.headers, reportData.rows);
    } catch (err) {
      Alert.alert(
        'CSV Export',
        err instanceof Error ? err.message : 'Unable to export CSV report.'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportExcel = async () => {
    setExportBusy(true);
    try {
      const filename = `${reportType}-${selectedMonth}.xls`;
      await exportExcelAndShare(
        filename,
        reportData.title,
        reportData.headers,
        reportData.rows
      );
    } catch (err) {
      Alert.alert(
        'Excel Export',
        err instanceof Error ? err.message : 'Unable to export Excel report.'
      );
    } finally {
      setExportBusy(false);
    }
  };

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: colors.text }]}>Reports &amp; Analytics</Text>
        <Text style={[styles.sub, { color: colors.textMuted, marginBottom: spacing.md }]}>
          Total Outstanding Balance: {formatINR(totalOutstandingAll)}
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

        <FilterChips
          selected={reportType}
          onSelect={(v) => setReportType(v as ReportType)}
          options={[
            { value: 'monthly_collection', label: 'Monthly Collection' },
            { value: 'student_history', label: 'Student History' },
            { value: 'pending', label: 'Pending Payments' },
            { value: 'stop_wise', label: 'Stop-Wise' },
            { value: 'revenue_summary', label: 'Revenue Summary' },
          ]}
        />

        <FilterChips
          selected={selectedMonth}
          onSelect={setSelectedMonth}
          options={monthOptions}
        />

        {/* Segmented Pill Date Filters */}
        <View style={styles.splitDateRow}>
          <PillInput
            label="From Date (Optional)"
            variant="left"
            surface="solid"
            value={fromDate}
            onChangeText={setFromDate}
            placeholder="YYYY-MM-DD"
          />
          <PillInput
            label="To Date (Optional)"
            variant="right"
            surface="solid"
            value={toDate}
            onChangeText={setToDate}
            placeholder="YYYY-MM-DD"
          />
        </View>

        {loading && students.length === 0 ? (
          <LoadingSkeleton />
        ) : (
          <AppCard style={{ marginTop: spacing.md }}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.repTitle, { color: colors.text }]}>
                  {reportData.title}
                </Text>
                <Text style={[styles.repSub, { color: colors.textMuted }]}>
                  {reportData.summary}
                </Text>
              </View>
              <StatusBadge label={`${reportData.rows.length} rows`} tone="info" />
            </View>

            <View style={styles.exportRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={exportBusy}
                onPress={() => void handleExportPdf()}
                style={[styles.exportPillBtn, { backgroundColor: colors.secondary }]}
              >
                {exportBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Download size={14} color="#FFFFFF" />
                    <Text style={styles.exportPillText}>PDF</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={exportBusy}
                onPress={() => void handleExportExcel()}
                style={[styles.exportPillBtn, { backgroundColor: colors.primary }]}
              >
                <FileSpreadsheet size={14} color="#FFFFFF" />
                <Text style={styles.exportPillText}>Excel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={exportBusy}
                onPress={() => void handleExportCsv()}
                style={[styles.exportPillBtn, { backgroundColor: colors.accent }]}
              >
                <FileSpreadsheet size={14} color="#FFFFFF" />
                <Text style={styles.exportPillText}>CSV</Text>
              </TouchableOpacity>
            </View>

            {reportData.rows.length === 0 ? (
              <Text style={{ color: colors.textMuted, marginTop: spacing.md, fontSize: 13 }}>
                No matching records for the selected filters.
              </Text>
            ) : (
              <ScrollView
                horizontal
                style={[styles.tableWrap, { borderColor: colors.border }]}
              >
                <View>
                  <View style={[styles.tRow, { backgroundColor: colors.primary }]}>
                    {reportData.headers.map((h) => (
                      <Text key={h} style={styles.thCell}>
                        {h}
                      </Text>
                    ))}
                  </View>
                  {reportData.rows.map((row, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.tRow,
                        {
                          borderBottomColor: colors.border,
                          borderBottomWidth: idx === reportData.rows.length - 1 ? 0 : 1,
                          backgroundColor:
                            idx % 2 === 1 ? colors.cardAlt : colors.card,
                        },
                      ]}
                    >
                      {row.map((cell, ci) => (
                        <Text key={ci} style={[styles.tdCell, { color: colors.text }]}>
                          {cell}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}
          </AppCard>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 112 },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  splitDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  repTitle: { fontSize: 16, fontWeight: '700' },
  repSub: { fontSize: 12, marginTop: 2 },
  exportRow: { flexDirection: 'row', gap: 8, marginTop: spacing.md },
  exportPillBtn: {
    flex: 1,
    height: 40,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  exportPillText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  tableWrap: {
    marginTop: spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tRow: { flexDirection: 'row', alignItems: 'center' },
  thCell: {
    width: 118,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  tdCell: {
    width: 118,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 12,
  },
});
