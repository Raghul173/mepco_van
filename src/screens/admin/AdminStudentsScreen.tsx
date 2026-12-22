import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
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
  Pencil,
  Plus,
  UserPlus,
  X,
} from 'lucide-react-native';
import { CenterBlurCardModal } from '../../components/CenterBlurCardModal';
import { StudentProfileModal } from '../../components/StudentProfileModal';
import {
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
  getTodayIsoDate,
} from '../../utils/formatters';
import { DEPARTMENT_OPTIONS, matchesDepartmentQuery } from '../../utils/departments';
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
  const [deptDropdownOpen, setDeptDropdownOpen] = useState(false);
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
        matchesDepartmentQuery(s.department, q) ||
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
    setDeptDropdownOpen(false);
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
    setDeptDropdownOpen(false);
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
          numColumns={2}
          keyExtractor={(item) => item.id}
          columnWrapperStyle={styles.gridRow}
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
            const initials = getInitials(item.fullName);
            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => setSelectedStudent(item)}
                onLongPress={() => {
                  if (isAdmin) handleDeleteStudent(item);
                }}
                style={[
                  styles.profileCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  },
                ]}
              >
                {/* Compact Sky-Blue Banner */}
                <View
                  style={[
                    styles.cardBanner,
                    { backgroundColor: isDark ? '#1B355B' : '#CBE7FF' },
                  ]}
                >
                  <View style={styles.cloudBlobOne} />
                  <View style={styles.cloudBlobTwo} />
                </View>

                {/* Overlapping Initials Avatar (Sky Blue Ring) */}
                <View style={styles.avatarWrap}>
                  <View
                    style={[
                      styles.avatarOuter,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.secondary,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.avatarInner,
                        { backgroundColor: isDark ? colors.cardAlt : '#E0F2FE' },
                      ]}
                    >
                      <Text style={[styles.avatarInitials, { color: colors.primary }]}>
                        {initials}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Compact Student Name & Academic Subtitle */}
                <Text
                  style={[styles.cardName, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {item.fullName}
                </Text>
                <Text
                  style={[styles.cardBio, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {item.department} • {item.academicYear}
                </Text>

                {/* Compact Pickup Stop & Fee Pill */}
                <View
                  style={[
                    styles.compactPill,
                    {
                      backgroundColor: isDark ? colors.cardAlt : '#F0F9FF',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.compactStop, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {stop?.name ?? 'Unassigned'}
                  </Text>
                  <Text style={[styles.compactFee, { color: colors.primary }]}>
                    {formatINR(item.monthlyFee)}/mo
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Glassmorphic Center Pop-Up Student Profile Card */}
      <StudentProfileModal
        student={selectedStudent}
        stop={selectedStudent?.pickupStopId ? stopMap.get(selectedStudent.pickupStopId) : undefined}
        outstandingAmount={
          selectedStudent ? outstandingByStudent.get(selectedStudent.id) ?? 0 : 0
        }
        payments={payments}
        isAdmin={isAdmin}
        onClose={() => setSelectedStudent(null)}
        onEdit={openEditModal}
        onDelete={handleDeleteStudent}
      />

      {/* Add / Edit Student Center Pop Card */}
      <CenterBlurCardModal
        visible={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        maxWidth={400}
        maxHeightRatio={0.86}
      >
        <View style={styles.formHeaderRow}>
          <View
            style={[
              styles.formHeaderBadge,
              {
                backgroundColor: isDark
                  ? 'rgba(14, 165, 233, 0.22)'
                  : '#DDF1FE',
                borderColor: isDark
                  ? 'rgba(125, 211, 252, 0.3)'
                  : 'rgba(255, 255, 255, 0.9)',
              },
            ]}
          >
            {editingStudent ? (
              <Pencil size={18} color={colors.primary} strokeWidth={2.1} />
            ) : (
              <UserPlus size={18} color={colors.primary} strokeWidth={2.1} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.formCardTitle, { color: colors.text }]}>
              {editingStudent ? 'Edit Student' : 'Add Student'}
            </Text>
            <Text style={[styles.formCardSub, { color: colors.textMuted }]}>
              {editingStudent
                ? 'Update profile & pickup stop'
                : 'Register a new van passenger'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setFormModalOpen(false)}
            activeOpacity={0.7}
            hitSlop={10}
            accessibilityLabel="Close student form"
            style={[
              styles.formCloseBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.1)'
                  : 'rgba(15, 23, 42, 0.05)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.7)',
              },
            ]}
          >
            <X size={18} color={isDark ? '#E2E8F0' : '#334155'} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.formScrollArea}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {formError ? <ErrorBanner message={formError} /> : null}
          <View style={styles.pillFormStack}>
            {/* Full Name (Full Pill) */}
            <View
              style={[
                styles.pillInputBox,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(255, 255, 255, 0.78)',
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(255, 255, 255, 0.95)',
                },
              ]}
            >
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Full Name *"
                placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
                style={[styles.pillInputText, { color: colors.text }]}
              />
            </View>

            {/* Department | Academic Year (Split Segmented Pill Row) */}
            <View style={styles.splitPillRow}>
              <View
                style={[
                  styles.splitPillLeft,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                  },
                ]}
              >
                <TextInput
                  value={department}
                  onChangeText={setDepartment}
                  placeholder="Dept (e.g. CSE) *"
                  placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
                  style={[styles.pillInputText, { color: colors.text, flex: 1 }]}
                />
                <TouchableOpacity
                  hitSlop={8}
                  onPress={() => {
                    setDeptDropdownOpen((o) => !o);
                    setYearDropdownOpen(false);
                    setStopDropdownOpen(false);
                  }}
                >
                  {deptDropdownOpen ? (
                    <ChevronUp size={16} color={colors.textMuted} />
                  ) : (
                    <ChevronDown size={16} color={colors.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setYearDropdownOpen((o) => !o);
                  setDeptDropdownOpen(false);
                  setStopDropdownOpen(false);
                }}
                style={[
                  styles.splitPillRight,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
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

            {deptDropdownOpen ? (
              <View
                style={[
                  styles.dropdownMenu,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                {DEPARTMENT_OPTIONS.map((opt, idx) => (
                  <TouchableOpacity
                    key={opt.short}
                    onPress={() => {
                      setDepartment(opt.short);
                      setDeptDropdownOpen(false);
                    }}
                    style={[
                      styles.dropdownItem,
                      {
                        borderBottomColor: colors.border,
                        borderBottomWidth:
                          idx === DEPARTMENT_OPTIONS.length - 1 ? 0 : 1,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color:
                            department.toLowerCase() === opt.short.toLowerCase()
                              ? colors.primary
                              : colors.text,
                          fontSize: 13,
                          fontWeight: '700',
                        }}
                      >
                        {opt.short}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                        {opt.full}
                      </Text>
                    </View>
                    {department.toLowerCase() === opt.short.toLowerCase() ? (
                      <Check size={16} color={colors.primary} />
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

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
                    {academicYear === yr ? (
                      <Check size={16} color={colors.primary} />
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {/* Student Mobile | Parent Mobile (Split Segmented Pill Row) */}
            <View style={styles.splitPillRow}>
              <View
                style={[
                  styles.splitPillLeft,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
                ]}
              >
                <TextInput
                  value={studentMobile}
                  onChangeText={setStudentMobile}
                  placeholder="Student Mobile *"
                  placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
                  keyboardType="phone-pad"
                  maxLength={10}
                  style={[styles.pillInputText, { color: colors.text }]}
                />
              </View>
              <View
                style={[
                  styles.splitPillRight,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
                ]}
              >
                <TextInput
                  value={parentMobile}
                  onChangeText={setParentMobile}
                  placeholder="Parent Mobile *"
                  placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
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
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(255, 255, 255, 0.78)',
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(255, 255, 255, 0.95)',
                },
              ]}
            >
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email *"
                placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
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
                setDeptDropdownOpen(false);
                setYearDropdownOpen(false);
              }}
              style={styles.splitPillRow}
            >
              <View
                style={[
                  styles.splitStopLeft,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillInputText,
                    {
                      color: pickupStopId
                        ? colors.text
                        : isDark
                          ? '#94A3B8'
                          : '#64748B',
                    },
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
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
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
                  {pickupStopId === null ? (
                    <Check size={16} color={colors.primary} />
                  ) : null}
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
                    {pickupStopId === s.id ? (
                      <Check size={16} color={colors.primary} />
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {/* Monthly Fee | Joining Date (Split Segmented Pill Row) */}
            <View style={styles.splitPillRow}>
              <View
                style={[
                  styles.splitPillLeft,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
                ]}
              >
                <TextInput
                  value={monthlyFee}
                  onChangeText={setMonthlyFee}
                  placeholder="Fee (₹)"
                  placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
                  keyboardType="numeric"
                  style={[styles.pillInputText, { color: colors.text }]}
                />
              </View>
              <View
                style={[
                  styles.splitPillRight,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(255, 255, 255, 0.95)',
                  },
                ]}
              >
                <TextInput
                  value={joiningDate}
                  onChangeText={setJoiningDate}
                  placeholder="Joining Date"
                  placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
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
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <TextInput
                    value={stopEffectiveDate}
                    onChangeText={setStopEffectiveDate}
                    placeholder="Changed Date (YYYY-MM-DD) *"
                    placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
                    style={[styles.pillInputText, { color: colors.text }]}
                  />
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={formBusy}
          onPress={() => void handleSaveStudent()}
          style={[
            styles.pillSubmitBtn,
            { backgroundColor: colors.primary },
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
      </CenterBlurCardModal>
    </SafeAreaView>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  profileCard: {
    width: '48.5%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 8,
    shadowColor: '#0EA5E9',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardBanner: {
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  cloudBlobOne: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    top: -28,
    left: '24%',
  },
  cloudBlobTwo: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
    bottom: -30,
    right: '16%',
  },
  avatarWrap: {
    alignItems: 'center',
    marginTop: -24,
    marginBottom: 6,
  },
  avatarOuter: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '900',
  },
  cardName: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  cardBio: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 2,
    paddingHorizontal: 4,
  },
  compactPill: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    marginTop: 8,
    alignItems: 'center',
  },
  compactStop: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  compactFee: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    flexShrink: 0,
  },
  formHeaderBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCardTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  formCardSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 1,
  },
  formCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formScrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  pillFormStack: {
    gap: 10,
    paddingBottom: 6,
  },
  pillInputBox: {
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  splitPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitPillLeft: {
    flex: 1,
    height: 50,
    borderTopLeftRadius: 25,
    borderBottomLeftRadius: 25,
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  splitPillRight: {
    flex: 1,
    height: 50,
    borderTopLeftRadius: 7,
    borderBottomLeftRadius: 7,
    borderTopRightRadius: 25,
    borderBottomRightRadius: 25,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  splitStopLeft: {
    flex: 1,
    height: 50,
    borderTopLeftRadius: 25,
    borderBottomLeftRadius: 25,
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  splitCapRight: {
    width: 54,
    height: 50,
    borderTopLeftRadius: 7,
    borderBottomLeftRadius: 7,
    borderTopRightRadius: 25,
    borderBottomRightRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillInputText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  pillSubmitBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    flexShrink: 0,
    shadowColor: '#0284C7',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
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
