import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Receipt } from 'lucide-react-native';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  AppButton,
  AppCard,
  EmptyState,
  ErrorBanner,
  FilterChips,
  LoadingSkeleton,
  StatusBadge,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import { Payment } from '../../types/domain';
import { formatDateDisplay, formatINR, formatMonthLabel } from '../../utils/formatters';
import { spacing } from '../../theme/theme';

export function StudentHistoryScreen() {
  const { colors } = useTheme();
  const { user, vanSettings, refreshVersion } = useApp();

  const studentId = user?.studentId;
  const { data, loading, error, reload: load } = useAsyncData(
    async () => {
      const svc = getDataService();
      const [stu, payments] = await Promise.all([
        svc.getStudentById(studentId!),
        svc.getPayments({ studentId: studentId! }),
      ]);
      return { student: stu ?? undefined, payments };
    },
    [studentId, refreshVersion],
    Boolean(studentId)
  );

  const student = data?.student;
  const paidBills = useMemo(
    () =>
      (data?.payments ?? [])
        .filter((p) => p.status === 'completed')
        .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth)),
    [data?.payments]
  );

  const [yearFilter, setYearFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [receiptTarget, setReceiptTarget] = useState<Payment | null>(null);

  const yearOptions = useMemo(() => {
    const years = Array.from(new Set(paidBills.map((p) => p.billingMonth.slice(0, 4)))).sort(
      (a, b) => b.localeCompare(a)
    );
    return [{ value: 'all', label: 'All Years' }, ...years.map((y) => ({ value: y, label: y }))];
  }, [paidBills]);

  const monthOptions = useMemo(() => {
    const months = Array.from(new Set(paidBills.map((p) => p.billingMonth))).sort((a, b) =>
      b.localeCompare(a)
    );
    return [
      { value: 'all', label: 'All Months' },
      ...months.map((m) => ({ value: m, label: formatMonthLabel(m) })),
    ];
  }, [paidBills]);

  const filtered = useMemo(() => {
    return paidBills.filter((p) => {
      if (yearFilter !== 'all' && !p.billingMonth.startsWith(yearFilter)) return false;
      if (monthFilter !== 'all' && p.billingMonth !== monthFilter) return false;
      return true;
    });
  }, [paidBills, yearFilter, monthFilter]);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View style={styles.topBar}>
        <Text style={[styles.title, { color: colors.text }]}>Paid Bills & Receipts</Text>
        <Text style={[styles.sub, { color: colors.textMuted }]}>
          Monthly paid bills with PDF receipt download
        </Text>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        <FilterChips selected={yearFilter} onSelect={setYearFilter} options={yearOptions} />
        <FilterChips selected={monthFilter} onSelect={setMonthFilter} options={monthOptions} />
      </View>

      {loading && paidBills.length === 0 ? (
        <LoadingSkeleton />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="No paid bills yet"
              message="Confirmed monthly paid bills and PDF receipts will appear here."
              icon={<Receipt size={34} color={colors.textMuted} />}
            />
          }
          renderItem={({ item }) => (
            <AppCard style={{ marginBottom: spacing.md }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                    {formatMonthLabel(item.billingMonth)}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                    Paid on {formatDateDisplay(item.paymentDate)}
                    {item.paymentTime ? ` at ${item.paymentTime}` : ''}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                    Mode: {item.paymentMode === 'upi' ? 'GPay / UPI' : item.paymentMode.toUpperCase()}
                    {item.upiReference ? ` • Ref: ${item.upiReference}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: colors.success }}>
                    {formatINR(item.amount)}
                  </Text>
                  <StatusBadge label="PAID" tone="success" />
                </View>
              </View>

              <AppButton
                title="View & Download PDF Receipt"
                variant="outline"
                style={{ marginTop: spacing.md, minHeight: 38 }}
                icon={<Receipt size={15} color={colors.primary} />}
                onPress={() => setReceiptTarget(item)}
              />
            </AppCard>
          )}
        />
      )}

      <ReceiptModal
        visible={!!receiptTarget}
        payment={receiptTarget}
        student={student}
        settings={vanSettings}
        onClose={() => setReceiptTarget(null)}
      />
    </SafeAreaView>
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
});
