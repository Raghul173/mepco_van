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
import { Check, ChevronDown, ChevronUp, Plus, Trash2, User, UserPlus } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ErrorBanner,
  FilterChips,
  FormField,
  LoadingSkeleton,
  SearchField,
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
  getTodayIsoDate,
} from '../../utils/formatters';
import { radius, spacing } from '../../theme/theme';

export function AdminStudentsScreen() {
  const { colors } = useTheme();
  const { user, refreshVersion, notifyDataChanged } = useApp();
  const isAdmin = user?.role === 'admin';

  const { data, loading, error, reload: load } = useAsyncData(async () => {
    const svc = getDataService();
    const [students, stops, bills, payments] = await Promise.all([
      svc.getStudents(),
      svc.getPickupStops(),
      svc.getMonthlyBills(),
      svc.getPayments(),
    ]);
    return { students, stops, bills, payments };
  }, [refreshVersion]);

  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const stops: PickupStop[] = useMemo(() => data?.stops ?? [], [data?.stops]);
  const bills = useMemo(() => data?.bills ?? [], [data?.bills]);
  const payments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [stopFilter, setStopFilter] = useState('all');

  // Add/Edit Student modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('I Year');
  const [studentMobile, setStudentMobile] = useState('');
  const [parentMobile, setParentMobile] = useState('');
  const [email, setEmail] = useState('');
  const [pickupStopId, setPickupStopId] = useState<string | null>(null);
  const [stopDropdownOpen, setStopDropdownOpen] = useState(false);
  const [monthlyFee, setMonthlyFee] = useState('0');
  const [joiningDate, setJoiningDate] = useState(getTodayIsoDate());
  const [stopEffectiveDate, setStopEffectiveDate] = useState(getTodayIsoDate());
  const [formError, setFormError] = useState<string | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  // Student Detail Modal
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  const outstandingByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bills) {
      map.set(b.studentId, (map.get(b.studentId) ?? 0) + Math.max(0, b.remainingBalance));
    }
    return map;
  }, [bills]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (stopFilter !== 'all') {
        if (stopFilter === 'unassigned' && s.pickupStopId !== null) return false;
        if (stopFilter !== 'unassigned' && s.pickupStopId !== stopFilter) return false;
      }
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.studentMobile.includes(q)
      );
    });
  }, [students, stopFilter, search]);

  const openAddModal = () => {
    if (!isAdmin) return;
    setEditingStudent(null);
    setFullName('');
    setDepartment('');
    setAcademicYear('I Year');
    setStudentMobile('');
    setParentMobile('');
    setEmail('');
    const firstStop = stops[0];
    setPickupStopId(firstStop ? firstStop.id : null);
    setStopDropdownOpen(false);
    setMonthlyFee(firstStop ? String(firstStop.monthlyFee) : '0');
    setJoiningDate(getTodayIsoDate());
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditModal = (stu: Student) => {
    if (!isAdmin) return;
    setEditingStudent(stu);
    setFullName(stu.fullName);
    setDepartment(stu.department);
    setAcademicYear(stu.academicYear);
    setStudentMobile(stu.studentMobile);
    setParentMobile(stu.parentMobile);
    setEmail(stu.email);
    setPickupStopId(stu.pickupStopId);
    setStopDropdownOpen(false);
    setMonthlyFee(String(stu.monthlyFee));
    setJoiningDate(stu.joiningDate);
    setStopEffectiveDate(getTodayIsoDate());
    setFormError(null);
    setSelectedStudent(null);
    setFormModalOpen(true);
  };

  const handleSelectStopInForm = (stopId: string | null) => {
    setPickupStopId(stopId);
    setStopDropdownOpen(false);
    if (stopId) {
      const stop = stopMap.get(stopId);
      if (stop) setMonthlyFee(String(stop.monthlyFee));
    } else {
      setMonthlyFee('0');
    }
  };

  const handleSaveStudent = async () => {
    if (!user || !isAdmin || formBusy) return;
    setFormBusy(true);
    setFormError(null);
    try {
      const svc = getDataService();
      const feeNum = Number(monthlyFee) || 0;
      if (editingStudent) {
        const stopChanged = pickupStopId !== editingStudent.pickupStopId;
        await svc.updateStudent(
          editingStudent.id,
          {
            fullName,
            department,
            academicYear,
            studentMobile,
            parentMobile,
            email,
            pickupStopId,
            monthlyFee: feeNum,
            joiningDate,
            stopEffectiveDate: stopChanged ? stopEffectiveDate : undefined,
          },
          user
        );
        setSuccessMsg(
          stopChanged
            ? `Updated ${fullName} — new fee ${formatINR(feeNum)} effective ${formatDateDisplay(
                stopEffectiveDate
              )}.`
            : `Updated ${fullName}.`
        );
      } else {
        await svc.createStudent(
          {
            fullName,
            department,
            academicYear,
            studentMobile,
            parentMobile,
            email,
            pickupStopId,
            monthlyFee: feeNum,
            joiningDate,
            membershipStatus: 'active',
          },
          user
        );
        setSuccessMsg(`Added student ${fullName}.`);
      }
      setFormModalOpen(false);
      notifyDataChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleDeleteStudent = (stu: Student) => {
    if (!user || !isAdmin) return;
    Alert.alert(
      'Delete Student',
      `Remove ${stu.fullName} from the van students list? Past completed payment receipts remain in audit logs.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await getDataService().deleteStudent(stu.id, user);
              setSelectedStudent(null);
              setSuccessMsg(`Removed ${stu.fullName} from students list.`);
              notifyDataChanged();
            } catch (err) {
              Alert.alert(
                'Delete Blocked',
                err instanceof Error ? err.message : 'Unable to delete student.'
              );
            }
          },
        },
      ]
    );
  };

  const stopFilterOptions = [
    { value: 'all', label: 'All Stops' },
    ...stops.map((s) => ({ value: s.id, label: s.name })),
    { value: 'unassigned', label: 'Unassigned' },
  ];

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View style={styles.topBar}>
        <Text style={[styles.screenTitle, { color: colors.text }]}>Students</Text>
        {isAdmin ? (
          <TouchableOpacity
            onPress={openAddModal}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={18} color={colors.white} />
            <Text style={styles.addBtnText}>Add Student</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, dept, mobile..."
        />
        <View style={{ marginTop: 8 }}>
          <FilterChips
            options={stopFilterOptions}
            selected={stopFilter}
            onSelect={setStopFilter}
          />
        </View>
      </View>

      {loading && students.length === 0 ? (
        <LoadingSkeleton />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title="No students match"
              message="Try clearing filters or add a new student."
              icon={<UserPlus size={36} color={colors.textMuted} />}
              actionLabel={isAdmin ? 'Add Student' : undefined}
              onAction={isAdmin ? openAddModal : undefined}
            />
          }
          renderItem={({ item }) => {
            const stop = item.pickupStopId ? stopMap.get(item.pickupStopId) : undefined;
            const due = outstandingByStudent.get(item.id) ?? 0;
            return (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setSelectedStudent(item)}
              >
                <AppCard style={{ marginBottom: spacing.md }}>
                  <View style={styles.cardHeader}>
                    <View style={[styles.avatar, { backgroundColor: colors.cardAlt }]}>
                      <User size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stuName, { color: colors.text }]}>
                        {item.fullName}
                      </Text>
                      <Text style={[styles.stuMeta, { color: colors.textMuted }]}>
                        {item.department} ({item.academicYear}) • {item.studentMobile}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.metaBar, { borderTopColor: colors.border }]}>
                    <Text style={[styles.metaItem, { color: colors.textMuted }]}>
                      Stop:{' '}
                      <Text style={{ color: colors.text, fontWeight: '600' }}>
                        {stop?.name ?? 'Not assigned'}
                      </Text>
                    </Text>
                    <Text style={[styles.metaItem, { color: colors.textMuted }]}>
                      Fee:{' '}
                      <Text style={{ color: colors.text, fontWeight: '700' }}>
                        {formatINR(item.monthlyFee)}/mo
                      </Text>
                    </Text>
                    <Text
                      style={[
                        styles.metaItem,
                        { color: due > 0 ? colors.danger : colors.success, fontWeight: '700' },
                      ]}
                    >
                      Balance: {formatINR(due)}
                    </Text>
                  </View>
                </AppCard>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Student Profile Detail Modal */}
      <AppModal
        visible={!!selectedStudent}
        title="Student Details"
        onClose={() => setSelectedStudent(null)}
      >
        {selectedStudent ? (
          <View>
            <View style={{ marginBottom: spacing.md }}>
              <Text style={[styles.detailName, { color: colors.text }]}>
                {selectedStudent.fullName}
              </Text>
              <Text style={[styles.detailSub, { color: colors.textMuted }]}>
                {selectedStudent.department} • {selectedStudent.academicYear}
              </Text>
            </View>

            <DetailLine label="Email" value={selectedStudent.email} />
            <DetailLine label="Student Mobile" value={selectedStudent.studentMobile} />
            <DetailLine label="Parent Mobile" value={selectedStudent.parentMobile} />
            <DetailLine
              label="Pickup Stop"
              value={
                selectedStudent.pickupStopId
                  ? `${stopMap.get(selectedStudent.pickupStopId)?.name ?? '-'} (${
                      stopMap.get(selectedStudent.pickupStopId)?.pickupTime ?? ''
                    })`
                  : 'Unassigned'
              }
            />
            <DetailLine
              label="Monthly Fee"
              value={formatINR(selectedStudent.monthlyFee)}
            />
            <DetailLine
              label="Joining Date"
              value={formatDateDisplay(selectedStudent.joiningDate)}
            />
            {selectedStudent.stopEffectiveDate ? (
              <DetailLine
                label="Stop Changed Date"
                value={formatDateDisplay(selectedStudent.stopEffectiveDate)}
              />
            ) : null}
            <DetailLine
              label="Total Outstanding"
              value={formatINR(outstandingByStudent.get(selectedStudent.id) ?? 0)}
            />

            {isAdmin ? (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.lg }}>
                <AppButton
                  title="Edit / Change Stop"
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={() => openEditModal(selectedStudent)}
                />
                <AppButton
                  title="Delete"
                  variant="danger"
                  style={{ flex: 1 }}
                  icon={<Trash2 size={16} color={colors.white} />}
                  onPress={() => handleDeleteStudent(selectedStudent)}
                />
              </View>
            ) : null}

            <Text style={[styles.histHeading, { color: colors.text }]}>
              Payment History
            </Text>
            {payments.filter((p) => p.studentId === selectedStudent.id).length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                No payments recorded yet.
              </Text>
            ) : (
              payments
                .filter((p) => p.studentId === selectedStudent.id)
                .map((p) => (
                  <View
                    key={p.id}
                    style={[styles.payHistRow, { borderBottomColor: colors.border }]}
                  >
                    <View>
                      <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                        {formatMonthLabel(p.billingMonth)} • {p.paymentMode.toUpperCase()}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                        {p.receiptNumber} • {formatDateDisplay(p.paymentDate)}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: p.status === 'reversed' ? colors.danger : colors.success,
                        fontWeight: '700',
                      }}
                    >
                      {formatINR(p.amount)}
                    </Text>
                  </View>
                ))
            )}
          </View>
        ) : null}
      </AppModal>

      {/* Add / Edit Student Modal (Admin Only) */}
      <AppModal
        visible={formModalOpen}
        title={editingStudent ? 'Edit Student' : 'Add Student'}
        onClose={() => setFormModalOpen(false)}
      >
        {formError ? <ErrorBanner message={formError} /> : null}
        <FormField label="Full Name" value={fullName} onChangeText={setFullName} required />
        <FormField label="Department" value={department} onChangeText={setDepartment} required />

        <Text style={[styles.pickLabel, { color: colors.text }]}>Academic Year</Text>
        <View style={styles.chipsWrap}>
          {['I Year', 'II Year', 'III Year', 'IV Year'].map((yr) => (
            <TouchableOpacity
              key={yr}
              onPress={() => setAcademicYear(yr)}
              style={[
                styles.pickChip,
                {
                  backgroundColor: academicYear === yr ? colors.primary : colors.cardAlt,
                  borderColor: academicYear === yr ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color: academicYear === yr ? colors.white : colors.text,
                  fontSize: 12,
                  fontWeight: '600',
                }}
              >
                {yr}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <FormField
          label="Student Mobile"
          value={studentMobile}
          onChangeText={setStudentMobile}
          keyboardType="phone-pad"
          maxLength={10}
          required
        />
        <FormField
          label="Parent / Guardian Mobile"
          value={parentMobile}
          onChangeText={setParentMobile}
          keyboardType="phone-pad"
          maxLength={10}
          required
        />
        <FormField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          required
        />

        <Text style={[styles.pickLabel, { color: colors.text }]}>Assign Pickup Stop</Text>
        <View style={{ marginBottom: spacing.md }}>
          <TouchableOpacity
            onPress={() => setStopDropdownOpen((o) => !o)}
            style={[
              styles.dropdownTrigger,
              { backgroundColor: colors.cardAlt, borderColor: colors.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
                {pickupStopId && stopMap.get(pickupStopId)
                  ? `${stopMap.get(pickupStopId)!.name} (${stopMap.get(pickupStopId)!.pickupTime}) • ${formatINR(
                      stopMap.get(pickupStopId)!.monthlyFee
                    )}`
                  : 'Unassigned'}
              </Text>
            </View>
            {stopDropdownOpen ? (
              <ChevronUp size={18} color={colors.textMuted} />
            ) : (
              <ChevronDown size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          {stopDropdownOpen ? (
            <View
              style={[
                styles.dropdownMenu,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <TouchableOpacity
                onPress={() => handleSelectStopInForm(null)}
                style={[styles.dropdownItem, { borderBottomColor: colors.border }]}
              >
                <Text
                  style={{
                    color: pickupStopId === null ? colors.primary : colors.text,
                    fontSize: 13,
                    fontWeight: pickupStopId === null ? '700' : '500',
                  }}
                >
                  Unassigned
                </Text>
                {pickupStopId === null ? <Check size={16} color={colors.primary} /> : null}
              </TouchableOpacity>
              {stops.map((s, idx) => (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => handleSelectStopInForm(s.id)}
                  style={[
                    styles.dropdownItem,
                    {
                      borderBottomColor: colors.border,
                      borderBottomWidth: idx === stops.length - 1 ? 0 : 1,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: pickupStopId === s.id ? colors.primary : colors.text,
                        fontSize: 13,
                        fontWeight: pickupStopId === s.id ? '700' : '600',
                      }}
                    >
                      {s.name}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 1 }}>
                      {s.pickupTime} • {formatINR(s.monthlyFee)}/mo
                    </Text>
                  </View>
                  {pickupStopId === s.id ? <Check size={16} color={colors.primary} /> : null}
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>

        <FormField
          label="Monthly Fee (₹)"
          value={monthlyFee}
          onChangeText={setMonthlyFee}
          keyboardType="numeric"
        />
        {editingStudent && pickupStopId !== editingStudent.pickupStopId ? (
          <View
            style={[
              styles.stopChangeBox,
              { backgroundColor: colors.infoBg, borderColor: colors.secondary },
            ]}
          >
            <Text style={{ color: colors.secondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
              Amount changes from {formatINR(editingStudent.monthlyFee)} to{' '}
              {formatINR(Number(monthlyFee) || 0)} starting from the changed date below (earlier
              months &amp; completed payments stay unchanged).
            </Text>
            <FormField
              label="Changed Date (YYYY-MM-DD)"
              value={stopEffectiveDate}
              onChangeText={setStopEffectiveDate}
              required
            />
          </View>
        ) : null}
        <FormField
          label="Joining Date (YYYY-MM-DD)"
          value={joiningDate}
          onChangeText={setJoiningDate}
        />

        <AppButton
          title={editingStudent ? 'Save Changes' : 'Create Student'}
          loading={formBusy}
          onPress={handleSaveStudent}
        />
      </AppModal>
    </SafeAreaView>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.detailLine, { borderBottomColor: colors.border }]}>
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  screenTitle: { fontSize: 22, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  addBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  list: { padding: spacing.lg, paddingBottom: 112 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stuName: { fontSize: 15, fontWeight: '700' },
  stuMeta: { fontSize: 12, marginTop: 2 },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  metaItem: { fontSize: 12 },
  detailName: { fontSize: 19, fontWeight: '800' },
  detailSub: { fontSize: 13, marginTop: 2 },
  detailLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  histHeading: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  payHistRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  pickLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  pickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  stopChangeBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  dropdownMenu: {
    marginTop: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
});
