import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, CheckCheck } from 'lucide-react-native';
import {
  AppCard,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  StatusBadge,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import { formatDateDisplay } from '../../utils/formatters';
import { spacing } from '../../theme/theme';

export function NotificationsScreen() {
  const { colors } = useTheme();
  const { user, refreshVersion, notifyDataChanged } = useApp();

  const { data, loading, error, reload: load } = useAsyncData(
    () => getDataService().getNotifications(user!.role, user!.studentId),
    [user, refreshVersion],
    Boolean(user)
  );
  const list = useMemo(() => data ?? [], [data]);

  const handleMarkRead = async (id: string) => {
    await getDataService().markNotificationRead(id);
    notifyDataChanged();
  };

  const handleMarkAll = async () => {
    if (!user) return;
    await getDataService().markAllNotificationsRead(user.role, user.studentId);
    notifyDataChanged();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Text style={[styles.title, { color: colors.text }]}>Notifications</Text>
        <TouchableOpacity onPress={handleMarkAll} style={styles.markAllBtn}>
          <CheckCheck size={16} color={colors.secondary} />
          <Text style={{ color: colors.secondary, fontSize: 13, fontWeight: '700' }}>
            Mark all read
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
      </View>

      {loading && list.length === 0 ? (
        <LoadingSkeleton />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="All caught up"
              message="No notifications at the moment."
              icon={<Bell size={34} color={colors.textMuted} />}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => void handleMarkRead(item.id)}
            >
              <AppCard
                style={{
                  marginBottom: spacing.md,
                  borderColor: item.isRead ? colors.border : colors.secondary,
                }}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.nTitle, { color: colors.text, flex: 1 }]}>
                    {item.title}
                  </Text>
                  {!item.isRead ? <StatusBadge label="NEW" tone="info" /> : null}
                </View>
                <Text style={[styles.nMsg, { color: colors.textMuted }]}>
                  {item.message}
                </Text>
                <Text style={[styles.nDate, { color: colors.textMuted }]}>
                  {formatDateDisplay(item.createdAt)}
                </Text>
              </AppCard>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: { fontSize: 22, fontWeight: '800' },
  markAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  list: { padding: spacing.lg, paddingBottom: 32 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  nTitle: { fontSize: 14, fontWeight: '700' },
  nMsg: { fontSize: 13, marginTop: 4 },
  nDate: { fontSize: 11, marginTop: 6 },
});
