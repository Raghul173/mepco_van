import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Clock, Edit3, History, MapPin, Plus, Trash2, Users } from 'lucide-react-native';
import { CenterBlurCardModal } from '../../components/CenterBlurCardModal';
import { CenterCardHeader, PillActionButton, PillInput } from '../../components/GlassUI';
import {
  AppCard,
  EmptyState,
  ErrorBanner,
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PickupStopsScreen() {
  const { colors, isDark } = useTheme();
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

  // Stop form modal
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
  const [cachedInspectStop, setCachedInspectStop] = useState<PickupStop | null>(null);

  if (inspectStop && inspectStop !== cachedInspectStop) {
    setCachedInspectStop(inspectStop);
  }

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
    setInspectStop(null);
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

  const activeInspect = inspectStop ?? cachedInspectStop;
  const glassCardBg = isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(255, 255, 255, 0.68)';
  const glassCardBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.92)';

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Pickup Stops</Text>
          <Text style={[styles.subTitle, { color: colors.textMuted }]}>
            {stops.length} stop(s) configured
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={openAdd}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Plus size={17} color={colors.white} />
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
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => setInspectStop(item)}
                      style={[
                        styles.historyPillBtn,
                        {
                          backgroundColor: isDark ? colors.cardAlt : '#F2F9FF',
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Users size={14} color={colors.primary} />
                      <Text style={[styles.historyPillText, { color: colors.primary }]}>
                        Students &amp; History
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => openEdit(item)}
                      accessibilityLabel={`Edit ${item.name}`}
                      style={[
                        styles.iconAction,
                        { backgroundColor: colors.cardAlt, borderColor: colors.border },
                      ]}
                    >
                      <Edit3 size={16} color={colors.secondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => handleDelete(item)}
                      accessibilityLabel={`Delete ${item.name}`}
                      style={[
                        styles.iconAction,
                        { backgroundColor: colors.dangerBg, borderColor: colors.danger },
                      ]}
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </AppCard>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Add / Edit Stop Center Pop Card (Segmented Pill Form) */}
      <CenterBlurCardModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth={395}
        maxHeightRatio={0.85}
      >
        <CenterCardHeader
          icon={
            editing ? (
              <Edit3 size={18} color={colors.primary} strokeWidth={2.1} />
            ) : (
              <MapPin size={18} color={colors.primary} strokeWidth={2.1} />
            )
          }
          title={editing ? `Edit ${editing.name}` : 'Add Pickup Stop'}
          subtitle={editing ? 'Update route timing or monthly fee' : 'Configure new van pickup stop'}
          onClose={() => setModalOpen(false)}
        />

        <ScrollView
          style={styles.modalScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {formError ? <ErrorBanner message={formError} /> : null}
          <View style={styles.pillStack}>
            <PillInput
              label="Stop Name *"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Gandhipuram Bus Stand"
            />

            <View style={styles.splitRow}>
              <PillInput
                label="Pickup Time *"
                variant="left"
                value={pickupTime}
                onChangeText={setPickupTime}
                placeholder="07:35 AM"
              />
              <PillInput
                label="Stop Number *"
                variant="right"
                value={stopNumber}
                onChangeText={setStopNumber}
                placeholder="1"
                keyboardType="numeric"
              />
            </View>

            <PillInput
              label="Monthly Fee (₹) *"
              value={monthlyFee}
              onChangeText={setMonthlyFee}
              placeholder="1000"
              keyboardType="numeric"
            />

            {editing && Number(monthlyFee) !== editing.monthlyFee ? (
              <View
                style={[
                  styles.priceRuleBox,
                  { backgroundColor: colors.warningBg, borderColor: colors.warning },
                ]}
              >
                <Text
                  style={{
                    color: colors.warning,
                    fontSize: 12,
                    fontWeight: '700',
                    marginBottom: 10,
                  }}
                >
                  Price Change Protection: Existing bills stay unchanged. New fee applies
                  to future periods &amp; notifies active students.
                </Text>
                <View style={styles.pillStack}>
                  <PillInput
                    label="Effective Month (YYYY-MM)"
                    value={effectiveMonth}
                    onChangeText={setEffectiveMonth}
                    placeholder="2026-12"
                  />
                  <PillInput
                    label="Reason for Fee Change"
                    value={priceChangeReason}
                    onChangeText={setPriceChangeReason}
                    placeholder="e.g. Route fuel tariff revision"
                  />
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={{ marginTop: 14, flexShrink: 0 }}>
          <PillActionButton
            title={editing ? 'Save Stop Changes' : 'Add Stop'}
            variant="primary"
            loading={busy}
            onPress={() => void handleSave()}
          />
        </View>
      </CenterBlurCardModal>

      {/* Students & History Frosted Center Pop Card */}
      <CenterBlurCardModal
        visible={!!inspectStop}
        onClose={() => setInspectStop(null)}
        maxWidth={400}
        maxHeightRatio={0.84}
      >
        {activeInspect ? (
          <>
            <CenterCardHeader
              icon={<MapPin size={18} color={colors.primary} strokeWidth={2.1} />}
              title={activeInspect.name}
              subtitle={`Stop #${activeInspect.sequenceOrder} • ${activeInspect.pickupTime} • ${formatINR(
                activeInspect.monthlyFee
              )}/mo`}
              onClose={() => setInspectStop(null)}
            />

            <ScrollView
              style={styles.modalScroll}
              showsVerticalScrollIndicator={false}
              bounces={false}
              contentContainerStyle={{ paddingBottom: 4 }}
            >
              <View style={styles.inspectHeaderRow}>
                <Text style={[styles.subHead, { color: colors.text }]}>
                  Assigned Students
                </Text>
                <View
                  style={[
                    styles.countPill,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255, 255, 255, 0.09)'
                        : 'rgba(226, 238, 248, 0.82)',
                    },
                  ]}
                >
                  <Text style={[styles.countPillText, { color: colors.textMuted }]}>
                    {(studentsByStop.get(activeInspect.id) ?? []).length}
                  </Text>
                </View>
              </View>

              {(studentsByStop.get(activeInspect.id) ?? []).length === 0 ? (
                <View
                  style={[
                    styles.glassListCard,
                    { backgroundColor: glassCardBg, borderColor: glassCardBorder },
                  ]}
                >
                  <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                    No students assigned to this stop yet.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 7 }}>
                  {(studentsByStop.get(activeInspect.id) ?? []).map((st) => (
                    <View
                      key={st.id}
                      style={[
                        styles.studentPillCard,
                        { backgroundColor: glassCardBg, borderColor: glassCardBorder },
                      ]}
                    >
                      <View
                        style={[
                          styles.stuAvatar,
                          {
                            backgroundColor: isDark
                              ? 'rgba(14, 165, 233, 0.22)'
                              : '#DDF1FE',
                          },
                        ]}
                      >
                        <Text style={[styles.stuAvatarText, { color: colors.primary }]}>
                          {getInitials(st.fullName)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>
                          {st.fullName}
                        </Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                          {st.department} • {st.academicYear}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 18,
                  marginBottom: 8,
                }}
              >
                <History size={15} color={colors.primary} />
                <Text style={[styles.subHead, { color: colors.text, marginBottom: 0 }]}>
                  Historical Price Log
                </Text>
              </View>

              {priceHistory.filter((h) => h.stopId === activeInspect.id).length === 0 ? (
                <View
                  style={[
                    styles.glassListCard,
                    { backgroundColor: glassCardBg, borderColor: glassCardBorder },
                  ]}
                >
                  <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                    No price changes recorded for this stop.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 7 }}>
                  {priceHistory
                    .filter((h) => h.stopId === activeInspect.id)
                    .map((h) => (
                      <View
                        key={h.id}
                        style={[
                          styles.histCard,
                          { backgroundColor: glassCardBg, borderColor: glassCardBorder },
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text
                            style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}
                          >
                            {formatINR(h.oldFee)} → {formatINR(h.newFee)}
                          </Text>
                          <Text style={{ color: colors.textMuted, fontSize: 11.5, marginTop: 2 }}>
                            Effective {formatMonthLabel(h.effectiveMonth)} • {h.reason}
                          </Text>
                        </View>
                        <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                          {formatDateDisplay(h.createdAt)}
                        </Text>
                      </View>
                    ))}
                </View>
              )}
            </ScrollView>

            <View style={styles.inspectActions}>
              <PillActionButton
                title="Edit Stop"
                variant="glass"
                icon={<Edit3 size={15} color={colors.text} />}
                onPress={() => openEdit(activeInspect)}
                style={{ flex: 1 }}
              />
              <PillActionButton
                title="Close"
                variant="primary"
                onPress={() => setInspectStop(null)}
                style={{ flex: 1 }}
              />
            </View>
          </>
        ) : null}
      </CenterBlurCardModal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '800' },
  subTitle: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.full,
  },
  addText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  list: { padding: spacing.lg, paddingBottom: 112 },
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
  historyPillBtn: {
    flex: 1,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  historyPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  iconAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  pillStack: {
    gap: 10,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  priceRuleBox: {
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
  },
  inspectHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  subHead: { fontSize: 14, fontWeight: '700' },
  countPill: {
    minWidth: 22,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  glassListCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  studentPillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stuAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stuAvatarText: {
    fontSize: 12,
    fontWeight: '800',
  },
  histCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inspectActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    flexShrink: 0,
  },
});
