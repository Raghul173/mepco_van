import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BarChart3,
  Bell,
  ChevronRight,
  LogOut,
  MapPin,
  Moon,
  Settings,
  ShieldAlert,
} from 'lucide-react-native';
import { AppCard, AppModal } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { getDataService } from '../../services/serviceRegistry';
import { AuditLog } from '../../types/domain';
import { formatDateDisplay } from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

export function AdminMoreScreen({ navigation }: { navigation: any }) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, unreadNotifications, logout } = useApp();

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const handleOpenAudit = async () => {
    setAuditOpen(true);
    const logs = await getDataService().getAuditLogs();
    setAuditLogs(logs);
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>More</Text>
        <Text style={[styles.sub, { color: colors.textMuted, marginBottom: spacing.md }]}>
          {user?.fullName} ({user?.email})
        </Text>

        <AppCard style={{ padding: 0, overflow: 'hidden' }}>
          <MenuRow
            icon={<MapPin size={19} color={colors.secondary} />}
            title="Pickup Stop Management"
            subtitle="Add or remove stops, timings & monthly fees"
            onPress={() => navigation.navigate('PickupStops')}
          />
          <MenuRow
            icon={<BarChart3 size={19} color={colors.accent} />}
            title="Reports"
            subtitle="Export filtered reports as PDF, Excel & CSV"
            onPress={() => navigation.navigate('Reports')}
          />
          <MenuRow
            icon={<Settings size={19} color={colors.primary} />}
            title="Owner Settings"
            subtitle="Van name, vehicle number, seat capacity & contact info"
            onPress={() => navigation.navigate('VanSettings')}
          />
          <MenuRow
            icon={<Bell size={19} color={colors.warning} />}
            title="Notifications"
            subtitle={`${unreadNotifications} unread alerts`}
            onPress={() => navigation.navigate('Notifications')}
          />
          <MenuRow
            icon={<ShieldAlert size={19} color={colors.info} />}
            title="Audit Logs"
            subtitle="View payment, billing & stop change history"
            onPress={() => void handleOpenAudit()}
          />
          <MenuRow
            icon={<Moon size={19} color={colors.textMuted} />}
            title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            subtitle="Toggle application color theme"
            onPress={toggleTheme}
          />
          <MenuRow
            icon={<LogOut size={19} color={colors.danger} />}
            title="Sign Out"
            subtitle="Return to login screen"
            onPress={() => void logout()}
            last
          />
        </AppCard>
      </ScrollView>

      <AppModal
        visible={auditOpen}
        title="Admin Audit Logs"
        onClose={() => setAuditOpen(false)}
      >
        {auditLogs.map((log) => (
          <View
            key={log.id}
            style={[styles.auditRow, { borderBottomColor: colors.border }]}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
              {log.action} • {log.entityType}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
              {log.details}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }}>
              By {log.actorName} • {formatDateDisplay(log.createdAt)}
            </Text>
          </View>
        ))}
      </AppModal>
    </SafeAreaView>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
  last = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
  last?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.menuRow,
        !last && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: colors.cardAlt }]}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.menuTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.menuSub, { color: colors.textMuted }]}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 112 },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 14, fontWeight: '700' },
  menuSub: { fontSize: 12, marginTop: 2 },
  auditRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
});
