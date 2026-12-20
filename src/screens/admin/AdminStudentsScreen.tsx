import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react-native';
import {
  AppButton,
  AppModal,
  EmptyState,
  ErrorBanner,
  FilterChips,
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
  const { colors, isDark } = useTheme();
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
  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);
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
    setYearDropdownOpen(false);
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
    setYearDropdownOpen(false);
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

  const handleCallStudent = async (stu: Student) => {
    const cleanPhone = stu.studentMobile.replace(/[^\d+]/g, '');
    try {
      await Linking.openURL(`tel:${cleanPhone}`);
    } catch {
      Alert.alert('Student Mobile', `${stu.fullName}: ${stu.studentMobile}`);
    }
  };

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
            const initials = getInitials(item.fullName);
            return (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => setSelectedStudent(item)}
                style={[
                  styles.profileCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  },
                ]}
              >
                {/* Soft Sky-Blue Banner */}
                <View
                  style={[
                    styles.cardBanner,
                    { backgroundColor: isDark ? '#1E3A6D' : '#CBE7FF' },
                  ]}
                >
                  <View style={styles.cloudBlobOne} />
                  <View style={styles.cloudBlobTwo} />
                  {isAdmin ? (
                    <TouchableOpacity
                      onPress={() => openEditModal(item)}
                      hitSlop={8}
                      style={[
                        styles.bannerActionBtn,
                        { backgroundColor: colors.card },
                      ]}
                    >
                      <Pencil size={14} color={colors.primary} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Overlapping Initials Avatar with Purple / Red Ring */}
                <View style={styles.avatarWrap}>
                  <View
                    style={[
                      styles.avatarOuter,
                      {
                        backgroundColor: colors.card,
                        borderColor: due > 0 ? colors.danger : colors.primary,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.avatarInner,
                        { backgroundColor: isDark ? colors.cardAlt : '#EAF5FF' },
                      ]}
                    >
                      <Text style={[styles.avatarInitials, { color: colors.primary }]}>
                        {initials}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Centered Student Name & Academic Subtitle */}
                <Text style={[styles.cardName, { color: colors.text }]}>
                  {item.fullName}
                </Text>
                <Text style={[styles.cardBio, { color: colors.textMuted }]}>
                  {item.department} • {item.academicYear}
                </Text>

                {/* 3-Column Metric Pill Strip */}
                <View
                  style={[
                    styles.statsPill,
                    {
                      backgroundColor: isDark ? colors.cardAlt : '#F2F8FF',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.statCol}>
                    <Text
                      style={[styles.statVal, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {stop?.name ?? 'Unassigned'}
                    </Text>
                    <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                      Pickup Stop
                    </Text>
                  </View>
                  <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.statCol}>
                    <Text style={[styles.statVal, { color: colors.primary }]}>
                      {formatINR(item.monthlyFee)}
                    </Text>
                    <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                      Monthly Fee
                    </Text>
                  </View>
                  <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.statCol}>
                    <Text
                      style={[
                        styles.statVal,
                        { color: due > 0 ? colors.danger : colors.success },
                      ]}
                    >
                      {formatINR(due)}
                    </Text>
                    <Text style={[styles.statLbl, { color: colors.textMuted }]}>
                      Balance
                    </Text>
                  </View>
                </View>

                {/* Bottom Action Icons Row */}
                <View style={styles.cardIconsRow}>
                  <TouchableOpacity
                    onPress={() => void handleCallStudent(item)}
                    hitSlop={10}
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: isDark ? colors.cardAlt : '#EAF5FF' },
                    ]}
                  >
                    <Phone size={16} color={colors.secondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSelectedStudent(item)}
                    hitSlop={10}
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: isDark ? colors.cardAlt : '#F3E8FF' },
                    ]}
                  >
                    <Eye size={16} color={colors.primary} />
                  </TouchableOpacity>
                  {isAdmin ? (
                    <TouchableOpacity
                      onPress={() => handleDeleteStudent(item)}
                      hitSlop={10}
                      style={[
                        styles.iconActionBtn,
                        { backgroundColor: colors.dangerBg },
                      ]}
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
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
            <View
              style={[
                styles.cardBanner,
                { backgroundColor: isDark ? '#1E3A6D' : '#CBE7FF' },
              ]}
            >
              <View style={styles.cloudBlobOne} />
              <View style={styles.cloudBlobTwo} />
            </View>
            <View style={styles.avatarWrap}>
              <View
                style={[
                  styles.avatarOuter,
                  {
                    backgroundColor: colors.card,
                    borderColor:
                      (outstandingByStudent.get(selectedStudent.id) ?? 0) > 0
                        ? colors.danger
                        : colors.primary,
                  },
                ]}
              >
                <View
                  style={[
                    styles.avatarInner,
                    { backgroundColor: isDark ? colors.cardAlt : '#EAF5FF' },
                  ]}
                >
                  <Text style={[styles.avatarInitials, { color: colors.primary }]}>
                    {getInitials(selectedStudent.fullName)}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={[styles.cardName, { color: colors.text }]}>
              {selectedStudent.fullName}
            </Text>
            <Text style={[styles.cardBio, { color: colors.textMuted, marginBottom: spacing.md }]}>
              {selectedStudent.department} • {selectedStudent.academicYear}
            </Text>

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

      {/* Add / Edit Student Modal (Segmented Pill UI) */}
      <AppModal
        visible={formModalOpen}
        title={editingStudent ? 'Edit Student' : 'Add Student'}
        onClose={() => setFormModalOpen(false)}
      >
        {formError ? <ErrorBanner message={formError} /> : null}
        <View style={styles.pillFormStack}>
          {/* Full Name (Full Pill) */}
          <View
            style={[
              styles.pillInputBox,
              { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
            ]}
          >
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Full Name *"
              placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
              style={[styles.pillInputText, { color: colors.text }]}
            />
          </View>

          {/* Department | Academic Year (Split Segmented Pill Row) */}
          <View style={styles.splitPillRow}>
            <View
              style={[
                styles.splitPillLeft,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <TextInput
                value={department}
                onChangeText={setDepartment}
                placeholder="Department *"
                placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
                style={[styles.pillInputText, { color: colors.text }]}
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                setYearDropdownOpen((o) => !o);
                setStopDropdownOpen(false);
              }}
              style={[
                styles.splitPillRight,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <Text
                style={[styles.pillInputText, { color: colors.text }]}
                numberOfLines={1}
              >
                {academicYear}
              </Text>
              {yearDropdownOpen ? (
                <ChevronUp size={16} color={colors.textMuted} />
              ) : (
                <ChevronDown size={16} color={colors.textMuted} />
              )}
            </TouchableOpacity>
          </View>

          {yearDropdownOpen ? (
            <View
              style={[
                styles.dropdownMenu,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {['I Year', 'II Year', 'III Year', 'IV Year'].map((yr, idx) => (
                <TouchableOpacity
                  key={yr}
                  onPress={() => {
                    setAcademicYear(yr);
                    setYearDropdownOpen(false);
                  }}
                  style={[
                    styles.dropdownItem,
                    {
                      borderBottomColor: colors.border,
                      borderBottomWidth: idx === 3 ? 0 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: academicYear === yr ? colors.primary : colors.text,
                      fontSize: 13,
                      fontWeight: academicYear === yr ? '700' : '600',
                    }}
                  >
                    {yr}
                  </Text>
                  {academicYear === yr ? <Check size={16} color={colors.primary} /> : null}
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {/* Student Mobile | Parent Mobile (Split Segmented Pill Row) */}
          <View style={styles.splitPillRow}>
            <View
              style={[
                styles.splitPillLeft,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <TextInput
                value={studentMobile}
                onChangeText={setStudentMobile}
                placeholder="Student Mobile *"
                placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
                keyboardType="phone-pad"
                maxLength={10}
                style={[styles.pillInputText, { color: colors.text }]}
              />
            </View>
            <View
              style={[
                styles.splitPillRight,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <TextInput
                value={parentMobile}
                onChangeText={setParentMobile}
                placeholder="Parent Mobile *"
                placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
                keyboardType="phone-pad"
                maxLength={10}
                style={[styles.pillInputText, { color: colors.text, flex: 1 }]}
              />
            </View>
          </View>

          {/* Email Address (Full Pill) */}
          <View
            style={[
              styles.pillInputBox,
              { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
            ]}
          >
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email *"
              placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
              keyboardType="email-address"
              autoCapitalize="none"
              style={[styles.pillInputText, { color: colors.text }]}
            />
          </View>

          {/* Assign Pickup Stop | Chevron Cap (Segmented Pill Dropdown) */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setStopDropdownOpen((o) => !o);
              setYearDropdownOpen(false);
            }}
            style={styles.splitPillRow}
          >
            <View
              style={[
                styles.splitStopLeft,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <Text
                style={[
                  styles.pillInputText,
                  { color: pickupStopId ? colors.text : isDark ? '#94A3B8' : '#6B7280' },
                ]}
                numberOfLines={1}
              >
                {pickupStopId && stopMap.get(pickupStopId)
                  ? `${stopMap.get(pickupStopId)!.name} (${stopMap.get(pickupStopId)!.pickupTime})`
                  : 'Assign Pickup Stop'}
              </Text>
            </View>
            <View
              style={[
                styles.splitCapRight,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              {stopDropdownOpen ? (
                <ChevronUp size={18} color={colors.textMuted} />
              ) : (
                <ChevronDown size={18} color={colors.textMuted} />
              )}
            </View>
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

          {/* Monthly Fee | Joining Date (Split Segmented Pill Row) */}
          <View style={styles.splitPillRow}>
            <View
              style={[
                styles.splitPillLeft,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <TextInput
                value={monthlyFee}
                onChangeText={setMonthlyFee}
                placeholder="Fee (₹)"
                placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
                keyboardType="numeric"
                style={[styles.pillInputText, { color: colors.text }]}
              />
            </View>
            <View
              style={[
                styles.splitPillRight,
                { backgroundColor: isDark ? colors.cardAlt : '#EEF1F4' },
              ]}
            >
              <TextInput
                value={joiningDate}
                onChangeText={setJoiningDate}
                placeholder="Joining Date"
                placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
                style={[styles.pillInputText, { color: colors.text, flex: 1 }]}
              />
            </View>
          </View>

          {editingStudent && pickupStopId !== editingStudent.pickupStopId ? (
            <View
              style={[
                styles.stopChangeBox,
                { backgroundColor: colors.infoBg, borderColor: colors.secondary },
              ]}
            >
              <Text
                style={{
                  color: colors.secondary,
                  fontSize: 12,
                  fontWeight: '700',
                  marginBottom: 8,
                }}
              >
                Amount changes from {formatINR(editingStudent.monthlyFee)} to{' '}
                {formatINR(Number(monthlyFee) || 0)} starting from the changed date below:
              </Text>
              <View
                style={[
                  styles.pillInputBox,
                  { backgroundColor: colors.card },
                ]}
              >
                <TextInput
                  value={stopEffectiveDate}
                  onChangeText={setStopEffectiveDate}
                  placeholder="Changed Date (YYYY-MM-DD) *"
                  placeholderTextColor={isDark ? '#94A3B8' : '#6B7280'}
                  style={[styles.pillInputText, { color: colors.text }]}
                />
              </View>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={formBusy}
            onPress={() => void handleSaveStudent()}
            style={[
              styles.pillSubmitBtn,
              { backgroundColor: isDark ? colors.primary : '#111113' },
              formBusy && { opacity: 0.7 },
            ]}
          >
            {formBusy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.pillSubmitText}>
                {editingStudent ? 'Save Changes' : 'Create Student'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </AppModal>
    </SafeAreaView>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  profileCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 12,
    marginBottom: spacing.lg,
    shadowColor: '#0EA5E9',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardBanner: {
    height: 76,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  cloudBlobOne: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    top: -30,
    left: '26%',
  },
  cloudBlobTwo: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    bottom: -35,
    right: '18%',
  },
  bannerActionBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  avatarWrap: {
    alignItems: 'center',
    marginTop: -34,
    marginBottom: 8,
  },
  avatarOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 22,
    fontWeight: '900',
  },
  cardName: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  cardBio: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 3,
  },
  statsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginTop: 14,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  statLbl: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 26,
  },
  cardIconsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
    marginTop: 12,
    paddingBottom: 2,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  pillFormStack: {
    gap: 12,
    paddingTop: 4,
  },
  pillInputBox: {
    height: 54,
    borderRadius: 27,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  splitPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitPillLeft: {
    flex: 1,
    height: 54,
    borderTopLeftRadius: 27,
    borderBottomLeftRadius: 27,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  splitPillRight: {
    flex: 1,
    height: 54,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 27,
    borderBottomRightRadius: 27,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  splitStopLeft: {
    flex: 1,
    height: 54,
    borderTopLeftRadius: 27,
    borderBottomLeftRadius: 27,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  splitCapRight: {
    width: 60,
    height: 54,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 27,
    borderBottomRightRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillInputText: {
    fontSize: 14,
    fontWeight: '500',
  },
  pillSubmitBtn: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  pillSubmitText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  stopChangeBox: {
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
  },
  dropdownMenu: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
});
