import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronRight,
  CircleUserRound,
  History,
  LogOut,
  MapPin,
  Moon,
  PieChart,
  Sun,
} from 'lucide-react-native';
import { CenterBlurCardModal } from '../../components/CenterBlurCardModal';
import { CenterCardHeader, PillActionButton } from '../../components/GlassUI';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { getDataService } from '../../services/serviceRegistry';
import { AuditLog } from '../../types/domain';
import { formatDateDisplay } from '../../utils/formatters';
import { spacing } from '../../theme/theme';

export function AdminMoreScreen({ navigation }: { navigation: any }) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, vanSettings, logout } = useApp();

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const handleOpenAudit = async () => {
    setAuditOpen(true);
    const logs = await getDataService().getAuditLogs();
    setAuditLogs(logs);
  };

  const glassCardBg = isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(255, 255, 255, 0.68)';
  const glassCardBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.92)';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: colors.text }]}>Settings</Text>
        <Text style={[styles.screenSub, { color: colors.textMuted }]}>
          {user?.fullName} • {user?.email}
        </Text>

        {/* Van & Routes Section */}
        <SettingsSection title="Van & Route">
          <SettingsRow
            icon={<CircleUserRound size={20} color={colors.text} strokeWidth={1.75} />}
            label="Owner Settings"
            value={vanSettings?.vehicleNumber}
            onPress={() => navigation.navigate('VanSettings')}
          />
          <SettingsRow
            icon={<MapPin size={20} color={colors.text} strokeWidth={1.75} />}
            label="Pickup Stops"
            onPress={() => navigation.navigate('PickupStops')}
            last
          />
        </SettingsSection>

        {/* Reports & Records Section */}
        <SettingsSection title="Reports & Records">
          <SettingsRow
            icon={<PieChart size={20} color={colors.text} strokeWidth={1.75} />}
            label="Reports"
            onPress={() => navigation.navigate('Reports')}
          />
          <SettingsRow
            icon={<History size={20} color={colors.text} strokeWidth={1.75} />}
            label="Audit Logs"
            onPress={() => void handleOpenAudit()}
            last
          />
        </SettingsSection>

        {/* General Preferences Section */}
        <SettingsSection title="General">
          <SettingsRow
            icon={
              isDark ? (
                <Moon size={20} color={colors.text} strokeWidth={1.75} />
              ) : (
                <Sun size={20} color={colors.text} strokeWidth={1.75} />
              )
            }
            label="Light/Dark Mode"
            value={isDark ? 'Dark' : 'Light'}
            onPress={toggleTheme}
            last
          />
        </SettingsSection>

        {/* Account Session Section */}
        <SettingsSection title="Account">
          <SettingsRow
            icon={<LogOut size={20} color={colors.danger} strokeWidth={1.75} />}
            label="Sign Out"
            danger
            onPress={() => void logout()}
            last
          />
        </SettingsSection>
      </ScrollView>

      {/* Audit Logs Frosted Center Pop Card */}
      <CenterBlurCardModal
        visible={auditOpen}
        onClose={() => setAuditOpen(false)}
        maxWidth={400}
        maxHeightRatio={0.84}
      >
        <CenterCardHeader
          icon={<History size={18} color={colors.primary} strokeWidth={2.1} />}
          title="Audit Logs"
          subtitle={`${auditLogs.length} recorded event(s)`}
          onClose={() => setAuditOpen(false)}
        />

        <ScrollView
          style={styles.auditScroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
        >
          {auditLogs.length === 0 ? (
            <View
              style={[
                styles.auditCard,
                { backgroundColor: glassCardBg, borderColor: glassCardBorder },
              ]}
            >
              <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>
                No audit activity recorded yet.
              </Text>
            </View>
          ) : (
            auditLogs.map((log) => (
              <View
                key={log.id}
                style={[
                  styles.auditCard,
                  { backgroundColor: glassCardBg, borderColor: glassCardBorder },
                ]}
              >
                <View style={styles.auditTopRow}>
                  <Text style={[styles.auditAction, { color: colors.primary }]}>
                    {log.action}
                  </Text>
                  <Text style={[styles.auditEntity, { color: colors.textMuted }]}>
                    {log.entityType}
                  </Text>
                </View>
                <Text style={[styles.auditDetails, { color: colors.text }]}>
                  {log.details}
                </Text>
                <Text style={[styles.auditMeta, { color: colors.textMuted }]}>
                  By {log.actorName} • {formatDateDisplay(log.createdAt)}
                </Text>
              </View>
            ))
          )}
        </ScrollView>

        <View style={{ marginTop: 14, flexShrink: 0 }}>
          <PillActionButton
            title="Close"
            variant="glass"
            onPress={() => setAuditOpen(false)}
          />
        </View>
      </CenterBlurCardModal>
    </SafeAreaView>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { colors, isDark } = useTheme();
  return (
    <View style={styles.sectionWrap}>
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{title}</Text>
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: colors.card,
            borderColor: isDark ? colors.border : 'rgba(186, 230, 253, 0.5)',
            shadowColor: isDark ? '#000000' : '#0EA5E9',
            shadowOpacity: isDark ? 0.22 : 0.06,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  onPress,
  danger = false,
  last = false,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const dividerColor = isDark ? colors.border : '#EEF4FA';

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: dividerColor,
        },
      ]}
    >
      <View style={styles.rowIcon}>{icon}</View>
      <Text
        style={[
          styles.rowLabel,
          { color: danger ? colors.danger : colors.text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {value ? (
        <Text style={[styles.rowValue, { color: colors.textMuted }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      <ChevronRight
        size={17}
        color={danger ? colors.danger : colors.textMuted}
        strokeWidth={1.8}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: 112,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  screenSub: {
    fontSize: 12.5,
    marginTop: 2,
    marginBottom: spacing.xl,
  },
  sectionWrap: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '500',
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 12,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 16,
    gap: 13,
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  rowValue: {
    fontSize: 14,
    fontWeight: '400',
    marginRight: 2,
  },
  auditScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  auditCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  auditTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  auditAction: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  auditEntity: {
    fontSize: 11,
    fontWeight: '600',
  },
  auditDetails: {
    fontSize: 13,
    fontWeight: '500',
  },
  auditMeta: {
    fontSize: 11,
    marginTop: 4,
  },
});
