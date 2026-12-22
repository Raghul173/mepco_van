import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, Edit3, History, MapPin, Plus, Trash2 } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ErrorBanner,
  FormField,
  LoadingSkeleton,
  StatusBadge,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getDataService } from '../../services/serviceRegistry';
import { PickupStop, Student } from '../../types/domain';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  getCurrentBillingMonth,
  getNextBillingMonth,
} from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

export function PickupStopsScreen() {
  const { colors } = useTheme();
  const { user, refreshVersion, notifyDataChanged } = useApp();

  const { data, loading, error, reload: load } = useAsyncData(async () => {
    const svc = getDataService();
    const [stops, students, priceHistory] = await Promise.all([
      svc.getPickupStops(),
      svc.getStudents(),
      svc.getStopPriceHistory(),
    ]);
    return { stops, students, priceHistory };
  }, [refreshVersion]);

  const stops = useMemo(() => data?.stops ?? [], [data?.stops]);
  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const priceHistory = useMemo(() => data?.priceHistory ?? [], [data?.priceHistory]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Stop modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PickupStop | null>(null);
  const [name, setName] = useState('');
  const [pickupTime, setPickupTime] = useState('07:45 AM');
  const [stopNumber, setStopNumber] = useState('1');
  const [monthlyFee, setMonthlyFee] = useState('1000');
  const [effectiveMonth, setEffectiveMonth] = useState(() =>
    getNextBillingMonth(getCurrentBillingMonth())
  );
  const [priceChangeReason, setPriceChangeReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // View assigned students & history
  const [inspectStop, setInspectStop] = useState<PickupStop | null>(null);

  const studentsByStop = useMemo(() => {
    const map = new Map<string, Student[]>();
    for (const st of students) {
      if (st.pickupStopId) {
        const arr = map.get(st.pickupStopId) ?? [];
        arr.push(st);
        map.set(st.pickupStopId, arr);
      }
    }
    return map;
  }, [students]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPickupTime('07:45 AM');
    setStopNumber(String(stops.length + 1));
    setMonthlyFee('1000');
    setPriceChangeReason('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (stop: PickupStop) => {
    setEditing(stop);
    setName(stop.name);
    setPickupTime(stop.pickupTime);
    setStopNumber(String(stop.sequenceOrder));
    setMonthlyFee(String(stop.monthlyFee));
    setEffectiveMonth(getNextBillingMonth(getCurrentBillingMonth()));
    setPriceChangeReason('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!user || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      const svc = getDataService();
      const payload = {
        name,
        pickupTime,
        sequenceOrder: Number(stopNumber) || 1,
        monthlyFee: Number(monthlyFee) || 0,
        isActive: true,
        effectiveMonth,
        priceChangeReason,
      };
      if (editing) {
        await svc.updatePickupStop(editing.id, payload, user);
        setSuccessMsg(
          editing.monthlyFee !== payload.monthlyFee
            ? `Updated ${name} fee to ${formatINR(payload.monthlyFee)} effective ${formatMonthLabel(
                effectiveMonth
              )}. Historical bills untouched.`
            : `Updated stop ${name}.`
        );
      } else {
        await svc.createPickupStop(payload, user);
        setSuccessMsg(`Added pickup stop ${name}.`);
      }
      setModalOpen(false);
      notifyDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save stop.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (stop: PickupStop) => {
    if (!user) return;
    Alert.alert('Remove Pickup Stop', `Remove stop "${stop.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await getDataService().deletePickupStop(stop.id, user);
            setSuccessMsg(`Removed ${stop.name}.`);
            notifyDataChanged();
          } catch (err) {
            Alert.alert(
              'Cannot Remove Stop',
              err instanceof Error ? err.message : 'Stop is in use.'
            );
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Text style={[styles.title, { color: colors.text }]}>Pickup Stops</Text>
        <TouchableOpacity
          onPress={openAdd}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Plus size={18} color={colors.white} />
          <Text style={styles.addText}>Add Stop</Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}
      </View>

      {loading && stops.length === 0 ? (
        <LoadingSkeleton />
      ) : (
        <FlatList
          data={stops}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="No pickup stops configured"
              message="Tap 'Add Stop' to add pickup stops, stop numbers, timings, and monthly fees."
              icon={<MapPin size={34} color={colors.textMuted} />}
              actionLabel="Add Stop"
              onAction={openAdd}
            />
          }
          renderItem={({ item }) => {
            const assigned = (studentsByStop.get(item.id) ?? []).filter(
              (s) => s.membershipStatus === 'active'
            );
            return (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setInspectStop(item)}
                onLongPress={() => handleDelete(item)}
                style={{ marginBottom: spacing.md }}
              >
                <AppCard>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stopTitle, { color: colors.text }]}>
                        Stop #{item.sequenceOrder} • {item.name}
                      </Text>
                    </View>
                    <StatusBadge label={`${formatINR(item.monthlyFee)}/mo`} tone="info" />
                  </View>

                  <View style={styles.statsRow}>
                    <View style={styles.statItem}>
                      <Clock size={14} color={colors.accent} />
                      <Text style={[styles.statText, { color: colors.text }]}>
                        {item.pickupTime}
                      </Text>
                    </View>
                    <StatusBadge label={`${assigned.length} students`} tone="info" />
                  </View>

                  <View style={styles.actions}>
                    <AppButton
                      title="Students & History"
                      variant="outline"
                      style={{ flex: 1, minHeight: 38 }}
                      onPress={() => setInspectStop(item)}
                    />
                    <TouchableOpacity
                      onPress={() => openEdit(item)}
                      style={[
                        styles.iconAction,
                        { backgroundColor: colors.cardAlt, borderColor: colors.border },
                      ]}
                    >
                      <Edit3 size={17} color={colors.secondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(item)}
                      style={[
                        styles.iconAction,
                        { backgroundColor: colors.dangerBg, borderColor: colors.danger },
                      ]}
                    >
                      <Trash2 size={17} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </AppCard>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Add/Edit Stop Modal */}
      <AppModal
        visible={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'Add Stop'}
        onClose={() => setModalOpen(false)}
      >
        {formError ? <ErrorBanner message={formError} /> : null}
        <FormField label="Stop Name" value={name} onChangeText={setName} required />
        <FormField
          label="Pickup Time (e.g. 07:35 AM)"
          value={pickupTime}
          onChangeText={setPickupTime}
          required
        />
        <FormField
          label="Stop Number"
          value={stopNumber}
          onChangeText={setStopNumber}
          keyboardType="numeric"
          required
        />
        <FormField
          label="Monthly Fee (₹)"
          value={monthlyFee}
          onChangeText={setMonthlyFee}
          keyboardType="numeric"
          required
        />

        {editing && Number(monthlyFee) !== editing.monthlyFee ? (
          <View
            style={[
              styles.priceRuleBox,
              { backgroundColor: colors.warningBg, borderColor: colors.warning },
            ]}
          >
            <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
              Price Change Protection: Existing bills and payments remain unchanged. New fee applies
              to future periods &amp; notifies active students at this stop.
            </Text>
            <FormField
              label="Effective Month (YYYY-MM)"
              value={effectiveMonth}
              onChangeText={setEffectiveMonth}
            />
            <FormField
              label="Reason for Fee Change"
              value={priceChangeReason}
              onChangeText={setPriceChangeReason}
              placeholder="e.g. Route fuel tariff revision"
            />
          </View>
        ) : null}

        <AppButton
          title={editing ? 'Save Stop Changes' : 'Add Stop'}
          loading={busy}
          onPress={handleSave}
        />
      </AppModal>

      {/* Inspect Stop Students & Price History */}
      <AppModal
        visible={!!inspectStop}
        title={inspectStop ? `${inspectStop.name} Details` : 'Stop Details'}
        onClose={() => setInspectStop(null)}
      >
        {inspectStop ? (
          <View>
            <Text style={[styles.subHead, { color: colors.text }]}>
              Assigned Students
            </Text>
            {(studentsByStop.get(inspectStop.id) ?? []).length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: spacing.md }}>
                No students assigned to this stop yet.
              </Text>
            ) : (
              (studentsByStop.get(inspectStop.id) ?? []).map((st) => (
                <View
                  key={st.id}
                  style={[styles.histRow, { borderBottomColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                    {st.fullName} ({st.department})
                  </Text>
                </View>
              ))
            )}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.lg }}>
              <History size={16} color={colors.primary} />
              <Text style={[styles.subHead, { color: colors.text, marginTop: 0 }]}>
                Historical Price Log
              </Text>
            </View>
            {priceHistory.filter((h) => h.stopId === inspectStop.id).length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 6 }}>
                No price changes recorded for this stop.
              </Text>
            ) : (
              priceHistory
                .filter((h) => h.stopId === inspectStop.id)
                .map((h) => (
                  <View
                    key={h.id}
                    style={[styles.histRow, { borderBottomColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                        {formatINR(h.oldFee)} → {formatINR(h.newFee)}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                        Effective {formatMonthLabel(h.effectiveMonth)} • {h.reason}
                      </Text>
                    </View>
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                      {formatDateDisplay(h.createdAt)}
                    </Text>
                  </View>
                ))
            )}
          </View>
        ) : null}
      </AppModal>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  addText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  list: { padding: spacing.lg, paddingBottom: 32 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  stopTitle: { fontSize: 16, fontWeight: '700' },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statText: { fontSize: 13, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8, marginTop: spacing.md, alignItems: 'center' },
  iconAction: {
    width: 40,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRuleBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  subHead: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  histRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
});
