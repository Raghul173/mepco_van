import React, { useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Pencil, Phone, Trash2, X } from 'lucide-react-native';
import { CenterBlurCardModal } from './CenterBlurCardModal';
import { useTheme } from '../context/ThemeContext';
import { Payment, PickupStop, Student } from '../types/domain';
import {
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
  formatPaymentMode,
} from '../utils/formatters';

interface StudentProfileModalProps {
  student: Student | null;
  stop?: PickupStop;
  outstandingAmount: number;
  payments: Payment[];
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (student: Student) => void;
  onDelete: (student: Student) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatCompactDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const monthName = months[Number(m) - 1] ?? m;
  return `${d} ${monthName} '${y.slice(-2)}`;
}

function dialNumber(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return;
  void Linking.openURL(`tel:${cleaned}`);
}

/**
 * Glassmorphic centered pop-up card for a student's profile, styled with a
 * smooth frosted backdrop blur and layered translucent sky-blue surface.
 */
export function StudentProfileModal({
  student,
  stop,
  outstandingAmount,
  payments,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
}: StudentProfileModalProps) {
  const { colors, isDark } = useTheme();
  const [cachedStudent, setCachedStudent] = useState<Student | null>(student);

  if (student && student !== cachedStudent) {
    setCachedStudent(student);
  }

  const activeStudent = student ?? cachedStudent;
  if (!activeStudent) {
    return null;
  }

  const studentPayments = payments.filter((p) => p.studentId === activeStudent.id);

  const avatarGradient: readonly [string, string] = isDark
    ? ['#1D4E7A', '#0EA5E9']
    : ['#CFEBFB', '#91D4FA'];

  const primaryText = isDark ? '#F8FAFC' : '#111827';
  const mutedText = isDark ? '#94A3B8' : '#64748B';
  const dividerColor = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  const tagBg = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(226, 238, 248, 0.78)';
  const glassPanelBg = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.58)';
  const glassPanelBorder = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 255, 255, 0.88)';

  return (
    <CenterBlurCardModal
      visible={!!student}
      onClose={onClose}
      maxWidth={380}
      maxHeightRatio={0.84}
    >
      {/* Header Row: Left Avatar + Top-Right Close Button */}
      <View style={styles.topRow}>
        <View
          style={[
            styles.avatarRing,
            {
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.26)'
                : 'rgba(255, 255, 255, 0.95)',
            },
          ]}
        >
          <LinearGradient
            colors={avatarGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatarCircle}
          >
            <Text
              style={[
                styles.avatarInitials,
                { color: isDark ? '#F0F9FF' : '#0369A1' },
              ]}
            >
              {getInitials(activeStudent.fullName)}
            </Text>
          </LinearGradient>
        </View>

        <TouchableOpacity
          onPress={onClose}
          activeOpacity={0.7}
          hitSlop={10}
          accessibilityLabel="Close student profile"
          style={[
            styles.closeButton,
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

      {/* Scrollable Body Content */}
      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={[styles.studentName, { color: primaryText }]} numberOfLines={2}>
          {activeStudent.fullName}
        </Text>
        <Text style={[styles.studentSubtitle, { color: mutedText }]} numberOfLines={1}>
          {activeStudent.department} • {activeStudent.academicYear}
        </Text>

        {/* Soft Translucent Pill Tags */}
        <View style={styles.tagsRow}>
          <View style={[styles.tagPill, { backgroundColor: tagBg }]}>
            <MapPin size={12} color={mutedText} />
            <Text style={[styles.tagText, { color: mutedText }]} numberOfLines={1}>
              {stop ? `${stop.name} • ${stop.pickupTime}` : 'Unassigned Stop'}
            </Text>
          </View>

          <View style={[styles.tagPill, { backgroundColor: tagBg }]}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    activeStudent.membershipStatus === 'active'
                      ? colors.success
                      : colors.warning,
                },
              ]}
            />
            <Text style={[styles.tagText, { color: mutedText }]}>
              {activeStudent.membershipStatus.charAt(0).toUpperCase() +
                activeStudent.membershipStatus.slice(1)}
            </Text>
          </View>
        </View>

        {/* 3-Column Stat Strip */}
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={[styles.statValue, { color: primaryText }]}>
              {formatINR(activeStudent.monthlyFee)}
            </Text>
            <Text style={[styles.statLabel, { color: mutedText }]}>Monthly Fee</Text>
          </View>

          <View style={[styles.statDivider, { backgroundColor: dividerColor }]} />

          <View style={styles.statCol}>
            <Text
              style={[
                styles.statValue,
                {
                  color: outstandingAmount > 0 ? colors.danger : colors.success,
                },
              ]}
            >
              {formatINR(outstandingAmount)}
            </Text>
            <Text style={[styles.statLabel, { color: mutedText }]}>Outstanding</Text>
          </View>

          <View style={[styles.statDivider, { backgroundColor: dividerColor }]} />

          <View style={styles.statCol}>
            <Text style={[styles.statValue, { color: primaryText }]}>
              {formatCompactDate(activeStudent.joiningDate)}
            </Text>
            <Text style={[styles.statLabel, { color: mutedText }]}>Joined</Text>
          </View>
        </View>

        {/* Frosted Contact Mini-Card (Tappable to Call) */}
        <View
          style={[
            styles.contactGlassBox,
            {
              backgroundColor: glassPanelBg,
              borderColor: glassPanelBorder,
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => dialNumber(activeStudent.studentMobile)}
            style={styles.contactCol}
          >
            <View style={styles.contactLabelRow}>
              <Phone size={11} color={colors.primary} />
              <Text style={[styles.contactLabel, { color: mutedText }]}>Student</Text>
            </View>
            <Text style={[styles.contactValue, { color: primaryText }]}>
              {activeStudent.studentMobile || '-'}
            </Text>
          </TouchableOpacity>

          <View style={[styles.contactDivider, { backgroundColor: dividerColor }]} />

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => dialNumber(activeStudent.parentMobile)}
            style={styles.contactCol}
          >
            <View style={styles.contactLabelRow}>
              <Phone size={11} color={colors.primary} />
              <Text style={[styles.contactLabel, { color: mutedText }]}>Parent</Text>
            </View>
            <Text style={[styles.contactValue, { color: primaryText }]}>
              {activeStudent.parentMobile || '-'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Payment History */}
        <View style={styles.historySection}>
          <View style={styles.historyHeaderRow}>
            <Text style={[styles.historyTitle, { color: primaryText }]}>
              Payment History
            </Text>
            <View style={[styles.countPill, { backgroundColor: tagBg }]}>
              <Text style={[styles.countPillText, { color: mutedText }]}>
                {studentPayments.length}
              </Text>
            </View>
          </View>

          {studentPayments.length === 0 ? (
            <View
              style={[
                styles.emptyHistoryBox,
                {
                  backgroundColor: glassPanelBg,
                  borderColor: glassPanelBorder,
                },
              ]}
            >
              <Text style={[styles.emptyHistoryText, { color: mutedText }]}>
                No payments recorded yet.
              </Text>
            </View>
          ) : (
            <View style={styles.historyList}>
              {studentPayments.map((p) => (
                <View
                  key={p.id}
                  style={[
                    styles.historyRow,
                    {
                      backgroundColor: glassPanelBg,
                      borderColor: glassPanelBorder,
                    },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text
                      style={[styles.historyRowTitle, { color: primaryText }]}
                      numberOfLines={1}
                    >
                      {formatMonthLabel(p.billingMonth)} •{' '}
                      {formatPaymentMode(p.paymentMode)}
                    </Text>
                    <Text
                      style={[styles.historyRowMeta, { color: mutedText }]}
                      numberOfLines={1}
                    >
                      {p.receiptNumber} • {formatDateDisplay(p.paymentDate)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.historyAmount,
                      {
                        color:
                          p.status === 'reversed' ? colors.danger : colors.primary,
                      },
                    ]}
                  >
                    {formatINR(p.amount)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Signature Action Bar */}
      {isAdmin ? (
        <View style={styles.actionRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onEdit(activeStudent)}
            style={[
              styles.primaryGlassBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.56)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.28)'
                  : 'rgba(255, 255, 255, 0.94)',
              },
            ]}
          >
            <Pencil size={15} color={primaryText} strokeWidth={2.1} />
            <Text style={[styles.primaryGlassBtnText, { color: primaryText }]}>
              Edit / Change Stop
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onDelete(activeStudent)}
            accessibilityLabel="Delete student"
            style={[
              styles.circleActionBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(239, 68, 68, 0.18)'
                  : '#FFFFFF',
                borderColor: isDark
                  ? 'rgba(248, 113, 113, 0.35)'
                  : 'rgba(255, 255, 255, 0.95)',
              },
            ]}
          >
            <Trash2 size={19} color={colors.danger} strokeWidth={2.1} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.actionRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onClose}
            style={[
              styles.primaryGlassBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.56)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.28)'
                  : 'rgba(255, 255, 255, 0.94)',
              },
            ]}
          >
            <Text style={[styles.primaryGlassBtnText, { color: primaryText }]}>
              Close
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </CenterBlurCardModal>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
    flexShrink: 0,
  },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    padding: 2,
    shadowColor: '#0284C7',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  avatarCircle: {
    flex: 1,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 4,
  },
  studentName: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 29,
  },
  studentSubtitle: {
    fontSize: 14.5,
    fontWeight: '500',
    marginTop: 3,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 10,
    maxWidth: '100%',
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 18,
    paddingVertical: 4,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  statValue: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 3,
  },
  statDivider: {
    width: 1,
    height: 32,
  },
  contactGlassBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  contactCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  contactLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  contactLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  contactValue: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  contactDivider: {
    width: 1,
    height: 28,
  },
  historySection: {
    marginTop: 16,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  historyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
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
  emptyHistoryBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  emptyHistoryText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  historyList: {
    gap: 7,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  historyRowTitle: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  historyRowMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  historyAmount: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    flexShrink: 0,
  },
  primaryGlassBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0284C7',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  primaryGlassBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  circleActionBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284C7',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
