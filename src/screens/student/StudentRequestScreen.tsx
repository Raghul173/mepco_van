import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, MapPin, Send } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppModal,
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
import { RequestType } from '../../types/domain';
import { formatDateDisplay, formatINR } from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

export function StudentRequestScreen() {
  const { colors } = useTheme();
  const { user, refreshVersion, notifyDataChanged } = useApp();

  const studentId = user?.studentId;
  const { data, loading, error, setError, reload: load } = useAsyncData(
    async () => {
      const svc = getDataService();
      const [student, stopList, requests] = await Promise.all([
        svc.getStudentById(studentId!),
        svc.getPickupStops(),
        svc.getTransportationRequests(studentId!),
      ]);
      return {
        student,
        stops: stopList.filter((s) => s.isActive),
        requests,
      };
    },
    [studentId, refreshVersion],
    Boolean(studentId)
  );

  const student = data?.student ?? null;
  const stops = useMemo(() => data?.stops ?? [], [data?.stops]);
  const requests = useMemo(() => data?.requests ?? [], [data?.requests]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedStopId, setSelectedStopId] = useState('');
  const [notes, setNotes] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const effectiveStopId = selectedStopId || stops[0]?.id || '';
  const requestType: RequestType =
    student?.membershipStatus === 'active' ? 'stop_change' : 'new_service';

  const activePending = useMemo(
    () =>
      requests.find((r) => r.status === 'pending' || r.status === 'waitlisted') ?? null,
    [requests]
  );

  const selectedStop = useMemo(
    () => stops.find((s) => s.id === effectiveStopId) ?? null,
    [stops, effectiveStopId]
  );

  const handleConfirmSubmit = async () => {
    if (!user || !student || !selectedStop || busy) return;
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await getDataService().submitTransportationRequest(
        {
          studentId: student.id,
          requestType,
          requestedStopId: selectedStop.id,
          notes,
        },
        user
      );
      setSummaryOpen(false);
      setNotes('');
      setSuccessMsg(
        `Request submitted for ${selectedStop.name} (${formatINR(selectedStop.monthlyFee)}/mo). Status: PENDING.`
      );
      notifyDataChanged();
    } catch (err) {
      setSummaryOpen(false);
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelPending = async (requestId: string) => {
    if (!user || busy) return;
    setBusy(true);
    setError(null);
    try {
      await getDataService().cancelTransportationRequest(requestId, user);
      setSuccessMsg('Pending request cancelled.');
      notifyDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.text }]}>Request Van Service</Text>
        <Text style={[styles.sub, { color: colors.textMuted, marginBottom: spacing.md }]}>
          Select your preferred pickup stop and submit for Admin approval
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}

        {loading && !student ? (
          <LoadingSkeleton />
        ) : student ? (
          <>
            {/* Active Request Status Tracker */}
            {activePending ? (
              <AppCard
                style={{
                  marginBottom: spacing.md,
                  borderColor: colors.warning,
                }}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>
                    Active Request Tracker
                  </Text>
                  <StatusBadge
                    label={activePending.status.toUpperCase()}
                    tone="warning"
                  />
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 6 }}>
                  Requested Stop: <Text style={{ color: colors.text, fontWeight: '700' }}>{activePending.requestedStopName}</Text> ({formatINR(activePending.requestedMonthlyFee)}/mo)
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                  Submitted: {formatDateDisplay(activePending.createdAt)} • Type:{' '}
                  {activePending.requestType === 'stop_change'
                    ? 'Stop Change'
                    : 'New Van Service'}
                </Text>
                {activePending.notes ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                    Notes: {activePending.notes}
                  </Text>
                ) : null}
                <AppButton
                  title="Cancel Pending Request"
                  variant="danger"
                  style={{ marginTop: spacing.md }}
                  loading={busy}
                  onPress={() => handleCancelPending(activePending.id)}
                />
              </AppCard>
            ) : (
              <AppCard style={{ marginBottom: spacing.md }}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Pre-Filled Student Details
                </Text>
                <View style={[styles.prefillBox, { backgroundColor: colors.cardAlt }]}>
                  <PrefillRow label="Name" value={student.fullName} />
                  <PrefillRow label="Register No" value={student.registerNumber} />
                  <PrefillRow
                    label="Dept & Year"
                    value={`${student.department} (${student.academicYear})`}
                  />
                  <PrefillRow label="Student Mobile" value={student.studentMobile} />
                  <PrefillRow label="Parent Mobile" value={student.parentMobile} />
                  <PrefillRow
                    label="Request Type"
                    value={
                      requestType === 'stop_change'
                        ? 'Pickup Stop Change (Admin Approval)'
                        : 'New Van Transportation Service'
                    }
                  />
                </View>

                <Text style={[styles.pickLabel, { color: colors.text }]}>
                  Select Preferred Pickup Stop *
                </Text>
                <View style={{ gap: 8, marginBottom: spacing.md }}>
                  {stops.map((stop) => {
                    const active = effectiveStopId === stop.id;
                    return (
                      <TouchableOpacity
                        key={stop.id}
                        onPress={() => setSelectedStopId(stop.id)}
                        style={[
                          styles.stopOption,
                          {
                            backgroundColor: active ? colors.primary : colors.cardAlt,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <MapPin
                              size={16}
                              color={active ? colors.accent : colors.primary}
                            />
                            <Text
                              style={{
                                color: active ? colors.white : colors.text,
                                fontWeight: '700',
                                fontSize: 14,
                              }}
                            >
                              {stop.name}
                            </Text>
                          </View>
                          <Text
                            style={{
                              color: active ? '#5EEAD4' : colors.secondary,
                              fontWeight: '800',
                              fontSize: 14,
                            }}
                          >
                            {formatINR(stop.monthlyFee)}/mo
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: active ? '#CBD5E1' : colors.textMuted,
                            fontSize: 12,
                            marginTop: 4,
                          }}
                        >
                          Pickup: {stop.pickupTime} • {stop.landmark}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <FormField
                  label="Additional Notes (Optional)"
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Any timing or boarding landmark notes..."
                  multiline
                />

                <AppButton
                  title="Review Request Summary"
                  variant="secondary"
                  icon={<Send size={16} color={colors.white} />}
                  onPress={() => {
                    if (!selectedStop) {
                      setError('Please select a pickup stop.');
                      return;
                    }
                    setSummaryOpen(true);
                  }}
                />
              </AppCard>
            )}

            {/* Past Request History */}
            <AppCard>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Request History
              </Text>
              {requests.length === 0 ? (
                <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 6 }}>
                  No requests submitted yet.
                </Text>
              ) : (
                requests.map((r) => (
                  <View
                    key={r.id}
                    style={[styles.histRow, { borderBottomColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                        {r.approvedStopName ?? r.requestedStopName} (
                        {formatINR(r.approvedMonthlyFee ?? r.requestedMonthlyFee)}/mo)
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>
                        {formatDateDisplay(r.createdAt)} •{' '}
                        {r.requestType === 'stop_change' ? 'Stop Change' : 'New Service'}
                      </Text>
                      {r.rejectionReason ? (
                        <Text style={{ color: colors.danger, fontSize: 11, marginTop: 2 }}>
                          Reason: {r.rejectionReason}
                        </Text>
                      ) : null}
                    </View>
                    <StatusBadge
                      label={r.status.toUpperCase()}
                      tone={
                        r.status === 'approved'
                          ? 'success'
                          : r.status === 'rejected' || r.status === 'cancelled'
                          ? 'danger'
                          : 'warning'
                      }
                    />
                  </View>
                ))
              )}
            </AppCard>
          </>
        ) : null}
      </ScrollView>

      {/* Request Summary Confirmation Modal */}
      <AppModal
        visible={summaryOpen}
        title="Confirm Request Summary"
        onClose={() => setSummaryOpen(false)}
      >
        {student && selectedStop ? (
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <CheckCircle2 size={20} color={colors.accent} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                Please review your request before submitting
              </Text>
            </View>
            <PrefillRow label="Student" value={`${student.fullName} (${student.registerNumber})`} />
            <PrefillRow label="Department" value={`${student.department} (${student.academicYear})`} />
            <PrefillRow label="Preferred Stop" value={selectedStop.name} />
            <PrefillRow label="Pickup Timing" value={selectedStop.pickupTime} />
            <PrefillRow label="Monthly Fee" value={`${formatINR(selectedStop.monthlyFee)}/month`} />
            {notes.trim() ? <PrefillRow label="Notes" value={notes.trim()} /> : null}
            <View style={{ marginTop: spacing.lg, gap: 10 }}>
              <AppButton
                title="Submit Request to Admin"
                variant="accent"
                loading={busy}
                onPress={handleConfirmSubmit}
              />
              <AppButton
                title="Edit Selection"
                variant="outline"
                onPress={() => setSummaryOpen(false)}
              />
            </View>
          </View>
        ) : null}
      </AppModal>
    </SafeAreaView>
  );
}

function PrefillRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.prefillRow}>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', textAlign: 'right', flex: 1 }}>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  prefillBox: {
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    gap: 6,
  },
  prefillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
    gap: 12,
  },
  pickLabel: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  stopOption: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
  },
  histRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
});
