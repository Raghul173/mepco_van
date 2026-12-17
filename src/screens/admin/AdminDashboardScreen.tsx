import React, { useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Armchair,
  Bell,
  Bus,
  IndianRupee,
  TrendingUp,
  UserX,
  Users,
} from 'lucide-react-native';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import {
  formatINR,
  formatMonthLabel,
  getCurrentBillingMonth,
} from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

export function AdminDashboardScreen({ navigation }: { navigation: any }) {
  const { colors, isDark } = useTheme();
  const { vanSettings, unreadNotifications, refreshVersion } = useApp();

  const currentMonth = useMemo(() => getCurrentBillingMonth(), []);
  const {
    data: metrics,
    loading,
    refreshing,
    error,
    reload: load,
  } = useAsyncData(
    () => getDataService().getAdminDashboardMetrics(currentMonth),
    [currentMonth, refreshVersion]
  );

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
        {/* Top Header: Van Emblem + Van Name + Circular Bell with Red Badge */}
        <View style={styles.headerRow}>
          <View style={styles.brandGroup}>
            <View style={[styles.brandCircle, { backgroundColor: colors.primary }]}>
              <Bus size={19} color={colors.white} />
            </View>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {vanSettings?.vanName ?? 'College Van'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('More', { screen: 'Notifications' })}
            style={[
              styles.bellBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Bell size={20} color={colors.text} />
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

        {loading && !metrics ? (
          <LoadingSkeleton />
        ) : metrics ? (
          <View
            style={[
              styles.analyticsContainer,
              {
                backgroundColor: isDark ? colors.cardAlt : '#F4FAFF',
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.sectionTop}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Van Overview
              </Text>
              <Text style={[styles.sectionPill, { color: colors.primary }]}>
                {formatMonthLabel(currentMonth)}
              </Text>
            </View>

            <View style={styles.kpiGrid}>
              <KpiCard
                label="Total Students in Van"
                value={String(metrics.activeStudents)}
                sub={`${metrics.totalRegisteredStudents} registered`}
                icon={<Users size={16} color={colors.secondary} />}
                cardBg={isDark ? colors.card : '#FFFFFF'}
                iconBg={isDark ? colors.infoBg : '#E0F2FE'}
                borderTint={colors.border}
                onPress={() => navigation.navigate('Students')}
              />
              <KpiCard
                label="Not Paid Fees"
                value={String(metrics.unpaidStudentsCount)}
                sub="Students pending"
                icon={<UserX size={16} color={colors.danger} />}
                cardBg={
                  metrics.unpaidStudentsCount > 0
                    ? isDark
                      ? '#2C1421'
                      : '#FFF1F2'
                    : isDark
                    ? colors.card
                    : '#FFFFFF'
                }
                iconBg={colors.dangerBg}
                borderTint={metrics.unpaidStudentsCount > 0 ? '#FECDD3' : colors.border}
                valueColor={metrics.unpaidStudentsCount > 0 ? colors.danger : colors.text}
                onPress={() => navigation.navigate('Payments')}
              />
              <KpiCard
                label="Collected This Month"
                value={formatINR(metrics.currentMonthCollection)}
                sub={formatMonthLabel(currentMonth)}
                icon={<IndianRupee size={16} color={colors.primary} />}
                cardBg={isDark ? colors.card : '#EFF8FF'}
                iconBg={isDark ? colors.demoBannerBg : '#EDE9FE'}
                borderTint={isDark ? colors.border : '#BAE6FD'}
                valueColor={colors.primary}
                onPress={() => navigation.navigate('Payments')}
              />
              <KpiCard
                label="Outstanding Amount"
                value={formatINR(metrics.totalOutstandingAmount)}
                sub="Pending balance"
                icon={<TrendingUp size={16} color={colors.accent} />}
                cardBg={isDark ? colors.card : '#F5F3FF'}
                iconBg={isDark ? colors.demoBannerBg : '#EDE9FE'}
                borderTint={isDark ? colors.border : '#DDD6FE'}
                valueColor={colors.text}
                onPress={() => navigation.navigate('Payments')}
              />
              <KpiCard
                label="Available Seats"
                value={String(metrics.availableSeats)}
                sub={`${metrics.occupiedSeats}/${metrics.totalCapacity} seats occupied`}
                icon={<Armchair size={16} color={colors.secondary} />}
                cardBg={isDark ? colors.card : '#FFFFFF'}
                iconBg={isDark ? colors.infoBg : '#E0F2FE'}
                borderTint={colors.border}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  cardBg,
  iconBg,
  borderTint,
  valueColor,
  onPress,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  cardBg: string;
  iconBg: string;
  borderTint: string;
  valueColor?: string;
  onPress?: () => void;
}) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.78 : 1}
      onPress={onPress}
      style={[
        styles.kpiCard,
        {
          backgroundColor: cardBg,
          borderColor: borderTint,
        },
      ]}
    >
      <View style={styles.kpiTop}>
        <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>{icon}</View>
        <Text style={[styles.kpiLabel, { color: colors.textMuted }]} numberOfLines={2}>
          {label}
        </Text>
      </View>
      <Text style={[styles.kpiVal, { color: valueColor ?? colors.text }]}>{value}</Text>
      <Text style={[styles.kpiSub, { color: colors.textMuted }]}>{sub}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 112 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 21, fontWeight: '800', flex: 1 },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0EA5E9',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -2,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  bellBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  analyticsContainer: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#0EA5E9',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  sectionPill: {
    fontSize: 12,
    fontWeight: '700',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    minHeight: 120,
    justifyContent: 'space-between',
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: { fontSize: 11, fontWeight: '700', flex: 1 },
  kpiVal: { fontSize: 23, fontWeight: '800', marginTop: 10 },
  kpiSub: { fontSize: 11, marginTop: 2, fontWeight: '500' },
});
