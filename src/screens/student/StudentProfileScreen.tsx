import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, LogOut, User } from 'lucide-react-native';
import { ContactOwnerCard } from '../../components/ContactOwnerCard';
import {
  AppButton,
  AppCard,
  ErrorBanner,
  LoadingSkeleton,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import { formatDateDisplay, formatINR } from '../../utils/formatters';
import { spacing } from '../../theme/theme';

export function StudentProfileScreen({ navigation }: { navigation: any }) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, vanSettings, unreadNotifications, logout, refreshVersion } = useApp();

  const studentId = user?.studentId;
  const { data, loading, error, reload: load } = useAsyncData(
    async () => {
      const svc = getDataService();
      const [student, stops] = await Promise.all([
        svc.getStudentById(studentId!),
        svc.getPickupStops(),
      ]);
      return { student, stops };
    },
    [studentId, refreshVersion],
    Boolean(studentId)
  );

  const student = data?.student ?? null;
  const stops = useMemo(() => data?.stops ?? [], [data?.stops]);

  const assignedStop = useMemo(
    () => stops.find((s) => s.id === student?.pickupStopId) ?? null,
    [stops, student?.pickupStopId]
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>My Profile</Text>
        <Text style={[styles.sub, { color: colors.textMuted, marginBottom: spacing.md }]}>
          Student details set by the van owner
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

        {loading && !student ? (
          <LoadingSkeleton />
        ) : student ? (
          <>
            <AppCard style={{ marginBottom: spacing.md }}>
              <View style={styles.headerRow}>
                <View style={[styles.avatar, { backgroundColor: colors.cardAlt }]}>
                  <User size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                    {student.fullName}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                    {student.registerNumber} • {student.email}
                  </Text>
                </View>
              </View>

              <ProfileLine label="Department" value={student.department} />
              <ProfileLine label="Academic Year" value={student.academicYear} />
              <ProfileLine label="Student Mobile" value={student.studentMobile} />
              <ProfileLine label="Parent Contact" value={student.parentMobile} />
              <ProfileLine
                label="Assigned Pickup Stop"
                value={
                  assignedStop
                    ? `${assignedStop.name} (${assignedStop.pickupTime})`
                    : 'Not Assigned'
                }
              />
              <ProfileLine label="Monthly Fee" value={formatINR(student.monthlyFee)} />
              <ProfileLine
                label="Joining Date"
                value={formatDateDisplay(student.joiningDate)}
              />
            </AppCard>

            <AppCard style={{ marginBottom: spacing.md }}>
              <TouchableOpacity
                onPress={() => navigation.navigate('Notifications')}
                style={styles.prefRow}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Bell size={18} color={colors.secondary} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                    Notifications ({unreadNotifications} unread)
                  </Text>
                </View>
                <Text style={{ color: colors.secondary, fontWeight: '700' }}>Open →</Text>
              </TouchableOpacity>

              <View style={[styles.prefRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                  Dark Theme Mode
                </Text>
                <Switch value={isDark} onValueChange={toggleTheme} />
              </View>
            </AppCard>

            <ContactOwnerCard settings={vanSettings} />

            <AppButton
              title="Sign Out"
              variant="danger"
              style={{ marginTop: spacing.lg }}
              icon={<LogOut size={16} color={colors.white} />}
              onPress={() => void logout()}
            />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileLine({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pLine, { borderBottomColor: colors.border }]}>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
});
