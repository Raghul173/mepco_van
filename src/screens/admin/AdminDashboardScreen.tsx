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
  ArrowUpRight,
  Bell,
  Bus,
  CreditCard,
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

  const feeRatio = useMemo(() => {
    if (!metrics) return 0;
    const total = metrics.currentMonthCollection + metrics.totalOutstandingAmount;
    if (total <= 0) return 100;
    return Math.min(100, Math.round((metrics.currentMonthCollection / total) * 100));
  }, [metrics]);

  const seatRatio = useMemo(() => {
    if (!metrics || metrics.totalCapacity <= 0) return 0;
    return Math.min(100, Math.round((metrics.occupiedSeats / metrics.totalCapacity) * 100));
  }, [metrics]);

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
        {/* Top Bar */}
        <View style={styles.headerRow}>
          <View style={styles.brandGroup}>
            <View style={[styles.brandCircle, { backgroundColor: colors.primary }]}>
              <Bus size={18} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.brandSub, { color: colors.textMuted }]}>
                ADMIN DASHBOARD
              </Text>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {vanSettings?.vanName ?? 'College Van'}
              </Text>
            </View>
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
          <View style={styles.stack}>
            {/* PANEL 1: Hero Collection Card + Quick Pill Actions + 3 Mini Snapshot Cards */}
            <View
              style={[
                styles.bentoPanel,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.heroTopRow}>
                <Text style={[styles.heroOverline, { color: colors.textMuted }]}>
                  Collected • {formatMonthLabel(currentMonth)}
                </Text>
                <View
                  style={[
                    styles.currencyPill,
                    {
                      backgroundColor: isDark ? colors.cardAlt : '#EAF5FF',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.currencyPillText, { color: colors.primary }]}>
                    INR ₹
                  </Text>
                </View>
              </View>

              <Text style={[styles.heroAmount, { color: colors.text }]}>
                {formatINR(metrics.currentMonthCollection)}
              </Text>

              <View style={styles.heroDeltaRow}>
                <View style={[styles.deltaBadge, { backgroundColor: colors.infoBg }]}>
                  <ArrowUpRight size={13} color={colors.info} />
                  <Text style={[styles.deltaText, { color: colors.info }]}>
                    {feeRatio}% collected
                  </Text>
                </View>
                <Text style={[styles.deltaMuted, { color: colors.textMuted }]}>
                  of {formatINR(metrics.currentMonthCollection + metrics.totalOutstandingAmount)} total
                </Text>
              </View>

              {/* Two Pill Navigation Buttons */}
              <View style={styles.pillActionsRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('Payments')}
                  style={[styles.pillBtnPrimary, { backgroundColor: colors.primary }]}
                >
                  <CreditCard size={16} color={colors.white} />
                  <Text style={styles.pillBtnPrimaryText}>Fees &amp; Bills</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('Students')}
                  style={[
                    styles.pillBtnOutline,
                    {
                      backgroundColor: isDark ? colors.cardAlt : '#F4F9FF',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Users size={16} color={colors.text} />
                  <Text style={[styles.pillBtnOutlineText, { color: colors.text }]}>
                    Students
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Embedded 3-Tile Van Snapshot Bar */}
              <View
                style={[
                  styles.snapshotTray,
                  {
                    backgroundColor: isDark ? colors.cardAlt : '#EAF5FF',
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.snapshotHeader}>
                  <Text style={[styles.snapshotTitle, { color: colors.text }]}>
                    Van Summary
                  </Text>
                  <Text style={[styles.snapshotSub, { color: colors.textMuted }]}>
                    {metrics.totalCapacity} total seats
                  </Text>
                </View>

                <View style={styles.miniRow}>
                  <MiniTile
                    title="In Van"
                    value={String(metrics.activeStudents)}
                    status="Active"
                    statusColor={colors.info}
                    onPress={() => navigation.navigate('Students')}
                  />
                  <MiniTile
                    title="Seats Left"
                    value={String(metrics.availableSeats)}
                    status="Open"
                    statusColor={colors.primary}
                  />
                  <MiniTile
                    title="Unpaid"
                    value={String(metrics.unpaidStudentsCount)}
                    status={metrics.unpaidStudentsCount > 0 ? 'Pending' : 'Clear'}
                    statusColor={
                      metrics.unpaidStudentsCount > 0 ? colors.danger : colors.success
                    }
                    onPress={() => navigation.navigate('Payments')}
                  />
                </View>
              </View>
            </View>

            {/* PANEL 2: 2x2 Bento Metric Grid with Saturated Purple Hero Card */}
            <View
              style={[
                styles.bentoPanel,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.gridRow}>
                {/* Saturated Purple Hero Tile */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('Payments')}
                  style={[styles.heroBentoTile, { backgroundColor: colors.primary }]}
                >
                  <View style={styles.bentoGlow} />
                  <View style={styles.bentoTopRow}>
                    <Text style={styles.heroTileLabel}>Collected</Text>
                    <View style={styles.heroTileIcon}>
                      <IndianRupee size={15} color={colors.white} />
                    </View>
                  </View>
                  <Text style={styles.heroTileValue}>
                    {formatINR(metrics.currentMonthCollection)}
                  </Text>
                  <View style={styles.heroTileFooter}>
                    <Text style={styles.heroTileFooterText}>
                      {formatMonthLabel(currentMonth)}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Top-Right: Not Paid Fees (Red highlight) */}
                <BentoLightTile
                  label="Not Paid Fees"
                  value={String(metrics.unpaidStudentsCount)}
                  badge={metrics.unpaidStudentsCount > 0 ? 'Pending' : 'All Paid'}
                  badgeBg={
                    metrics.unpaidStudentsCount > 0 ? colors.dangerBg : colors.successBg
                  }
                  badgeColor={
                    metrics.unpaidStudentsCount > 0 ? colors.danger : colors.success
                  }
                  icon={
                    <UserX
                      size={15}
                      color={metrics.unpaidStudentsCount > 0 ? colors.danger : colors.success}
                    />
                  }
                  iconBg={
                    metrics.unpaidStudentsCount > 0 ? colors.dangerBg : colors.successBg
                  }
                  onPress={() => navigation.navigate('Payments')}
                />
              </View>

              <View style={[styles.gridRow, { marginTop: 10 }]}>
                {/* Bottom-Left: Total Students (Sky Blue accent) */}
                <BentoLightTile
                  label="Total Students"
                  value={String(metrics.activeStudents)}
                  badge={`${metrics.totalRegisteredStudents} listed`}
                  badgeBg={colors.infoBg}
                  badgeColor={colors.info}
                  icon={<Users size={15} color={colors.secondary} />}
                  iconBg={colors.infoBg}
                  onPress={() => navigation.navigate('Students')}
                />

                {/* Bottom-Right: Outstanding Amount (Purple/Red accent) */}
                <BentoLightTile
                  label="Outstanding"
                  value={formatINR(metrics.totalOutstandingAmount)}
                  badge={metrics.totalOutstandingAmount > 0 ? 'Pending' : 'Zero'}
                  badgeBg={
                    metrics.totalOutstandingAmount > 0 ? colors.dangerBg : colors.infoBg
                  }
                  badgeColor={
                    metrics.totalOutstandingAmount > 0 ? colors.danger : colors.info
                  }
                  icon={<TrendingUp size={15} color={colors.primary} />}
                  iconBg={isDark ? colors.demoBannerBg : '#F3E8FF'}
                  onPress={() => navigation.navigate('Payments')}
                />
              </View>
            </View>

            {/* PANEL 3: Fee Collection & Seat Occupancy Visual Progress Card */}
            <View
              style={[
                styles.bentoPanel,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.progressHead}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.progressTitle, { color: colors.text }]}>
                    Monthly &amp; Seat Summary
                  </Text>
                  <Text style={[styles.progressSub, { color: colors.textMuted }]}>
                    Live collection and van capacity breakdown
                  </Text>
                </View>
                <View
                  style={[
                    styles.seatIconBox,
                    { backgroundColor: isDark ? colors.cardAlt : '#EAF5FF' },
                  ]}
                >
                  <Armchair size={18} color={colors.secondary} />
                </View>
              </View>

              <ProgressMeter
                label="Fee Collection"
                rightText={`${feeRatio}% (${formatINR(metrics.currentMonthCollection)})`}
                percent={feeRatio}
                fillColor={colors.primary}
                trackColor={
                  metrics.totalOutstandingAmount > 0
                    ? colors.dangerBg
                    : isDark
                    ? colors.cardAlt
                    : '#EAF5FF'
                }
              />

              <View style={{ height: 14 }} />

              <ProgressMeter
                label="Van Seat Occupancy"
                rightText={`${metrics.occupiedSeats}/${metrics.totalCapacity} seats (${seatRatio}%)`}
                percent={seatRatio}
                fillColor={colors.secondary}
                trackColor={isDark ? colors.cardAlt : '#EAF5FF'}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function MiniTile({
  title,
  value,
  status,
  statusColor,
  onPress,
}: {
  title: string;
  value: string;
  status: string;
  statusColor: string;
  onPress?: () => void;
}) {
  const { colors, isDark } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.78 : 1}
      onPress={onPress}
      style={[
        styles.miniTile,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? colors.border : '#DCEEFF',
        },
      ]}
    >
      <Text style={[styles.miniLabel, { color: colors.textMuted }]}>{title}</Text>
      <Text style={[styles.miniValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.miniStatus, { color: statusColor }]}>{status}</Text>
    </TouchableOpacity>
  );
}

function BentoLightTile({
  label,
  value,
  badge,
  badgeBg,
  badgeColor,
  icon,
  iconBg,
  onPress,
}: {
  label: string;
  value: string;
  badge: string;
  badgeBg: string;
  badgeColor: string;
  icon: React.ReactNode;
  iconBg: string;
  onPress?: () => void;
}) {
  const { colors, isDark } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.8 : 1}
      onPress={onPress}
      style={[
        styles.lightBentoTile,
        {
          backgroundColor: isDark ? colors.cardAlt : '#F5FAFF',
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.bentoTopRow}>
        <Text style={[styles.lightTileLabel, { color: colors.textMuted }]} numberOfLines={2}>
          {label}
        </Text>
        <View style={[styles.lightTileIcon, { backgroundColor: iconBg }]}>{icon}</View>
      </View>
      <Text style={[styles.lightTileValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <View style={[styles.lightTileBadge, { backgroundColor: badgeBg }]}>
        <Text style={[styles.lightTileBadgeText, { color: badgeColor }]}>{badge}</Text>
      </View>
    </TouchableOpacity>
  );
}

function ProgressMeter({
  label,
  rightText,
  percent,
  fillColor,
  trackColor,
}: {
  label: string;
  rightText: string;
  percent: number;
  fillColor: string;
  trackColor: string;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={styles.meterLabelRow}>
        <Text style={[styles.meterLabel, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.meterRight, { color: colors.textMuted }]}>{rightText}</Text>
      </View>
      <View style={[styles.meterTrack, { backgroundColor: trackColor }]}>
        <View
          style={[
            styles.meterFill,
            { width: `${Math.max(4, percent)}%`, backgroundColor: fillColor },
          ]}
        />
      </View>
    </View>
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
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandSub: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  title: { fontSize: 20, fontWeight: '800', marginTop: 1 },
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
  stack: { gap: 14 },
  bentoPanel: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    shadowColor: '#0EA5E9',
    shadowOpacity: 0.09,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroOverline: { fontSize: 13, fontWeight: '600' },
  currencyPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  currencyPillText: { fontSize: 11, fontWeight: '800' },
  heroAmount: {
    fontSize: 34,
    fontWeight: '900',
    marginTop: 6,
    letterSpacing: -0.5,
  },
  heroDeltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  deltaText: { fontSize: 11, fontWeight: '700' },
  deltaMuted: { fontSize: 12, fontWeight: '500' },
  pillActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.lg,
  },
  pillBtnPrimary: {
    flex: 1,
    height: 44,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  pillBtnPrimaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  pillBtnOutline: {
    flex: 1,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  pillBtnOutlineText: { fontSize: 13, fontWeight: '700' },
  snapshotTray: {
    marginTop: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 12,
  },
  snapshotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  snapshotTitle: { fontSize: 13, fontWeight: '800' },
  snapshotSub: { fontSize: 11, fontWeight: '600' },
  miniRow: { flexDirection: 'row', gap: 8 },
  miniTile: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 10,
  },
  miniLabel: { fontSize: 11, fontWeight: '600' },
  miniValue: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  miniStatus: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  heroBentoTile: {
    flex: 1,
    borderRadius: radius.lg,
    padding: 14,
    minHeight: 132,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  bentoGlow: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(14, 165, 233, 0.25)',
    top: -30,
    right: -25,
  },
  bentoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  heroTileLabel: { color: '#E9D5FF', fontSize: 12, fontWeight: '700', flex: 1 },
  heroTileIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTileValue: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginTop: 8 },
  heroTileFooter: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    marginTop: 6,
  },
  heroTileFooterText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  lightBentoTile: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    minHeight: 132,
    justifyContent: 'space-between',
  },
  lightTileLabel: { fontSize: 12, fontWeight: '700', flex: 1 },
  lightTileIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightTileValue: { fontSize: 24, fontWeight: '800', marginTop: 8 },
  lightTileBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
    marginTop: 6,
  },
  lightTileBadgeText: { fontSize: 10, fontWeight: '700' },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: 10,
  },
  progressTitle: { fontSize: 16, fontWeight: '800' },
  progressSub: { fontSize: 12, marginTop: 2 },
  seatIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meterLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  meterLabel: { fontSize: 12, fontWeight: '700' },
  meterRight: { fontSize: 12, fontWeight: '600' },
  meterTrack: {
    height: 12,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  meterFill: {
    height: 12,
    borderRadius: radius.full,
  },
});
