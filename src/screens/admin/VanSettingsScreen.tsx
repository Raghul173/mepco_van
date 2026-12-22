import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Bus,
  CheckCircle2,
  Download,
  IndianRupee,
  Moon,
  Sun,
} from 'lucide-react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ErrorBanner, SuccessBanner } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { getDataService } from '../../services/serviceRegistry';
import { spacing } from '../../theme/theme';

export function VanSettingsScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, vanSettings, refreshSettings, notifyDataChanged } = useApp();

  const [vanName, setVanName] = useState(vanSettings?.vanName ?? '');
  const [vehicleNumber, setVehicleNumber] = useState(
    vanSettings?.vehicleNumber ?? ''
  );
  const [totalCapacity, setTotalCapacity] = useState(
    String(vanSettings?.totalCapacity ?? 18)
  );
  const [ownerName, setOwnerName] = useState(vanSettings?.ownerName ?? '');
  const [ownerPhone, setOwnerPhone] = useState(vanSettings?.ownerPhone ?? '');
  const [ownerWhatsapp, setOwnerWhatsapp] = useState(
    vanSettings?.ownerWhatsapp ?? ''
  );
  const [ownerEmail, setOwnerEmail] = useState(vanSettings?.ownerEmail ?? '');
  const [ownerUpiId, setOwnerUpiId] = useState(vanSettings?.ownerUpiId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSave = async () => {
    if (!user || busy) return;
    const capNum = Number(totalCapacity);
    if (!vanName.trim() || !vehicleNumber.trim()) {
      setError('Van name and vehicle number are required.');
      return;
    }
    if (!Number.isInteger(capNum) || capNum < 1) {
      setError('Total seat capacity must be a whole number of at least 1.');
      return;
    }
    if (!ownerName.trim() || !ownerPhone.trim()) {
      setError('Owner name and phone number are required.');
      return;
    }

    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await getDataService().updateVanSettings(
        {
          vanName: vanName.trim(),
          vehicleNumber: vehicleNumber.trim(),
          totalCapacity: capNum,
          waitingListEnabled: false,
          ownerName: ownerName.trim(),
          ownerPhone: ownerPhone.trim(),
          ownerWhatsapp: ownerWhatsapp.trim(),
          ownerEmail: ownerEmail.trim(),
          ownerUpiId: ownerUpiId.trim(),
        },
        user
      );
      await refreshSettings();
      notifyDataChanged();
      setSuccessMsg('Owner & Van settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportSnapshot = async () => {
    try {
      const json = await getDataService().exportFullSnapshotJson();
      const file = new File(Paths.cache, 'college-van-backup.json');
      file.write(json);
      const can = await Sharing.isAvailableAsync();
      if (can) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export Data Snapshot',
        });
      } else {
        Alert.alert('Backup Created', `Saved snapshot at ${file.uri}`);
      }
    } catch (err) {
      Alert.alert(
        'Export Error',
        err instanceof Error ? err.message : 'Export failed.'
      );
    }
  };

  const handleVerifyUpi = () => {
    const clean = ownerUpiId.trim();
    if (!clean || !clean.includes('@')) {
      Alert.alert('UPI ID Check', 'Enter a valid UPI ID (e.g. name@okicici).');
      return;
    }
    Alert.alert('UPI ID Ready', `Students will see ${clean} for fee payments.`);
  };

  const canvasBg = isDark ? colors.background : '#FFFFFF';
  const pillBg = isDark ? colors.card : '#EFF5FA';
  const pillBorder = isDark ? colors.border : 'rgba(186, 230, 253, 0.45)';
  const capBg = isDark ? colors.cardAlt : '#E4F1FB';

  return (
    <KeyboardAvoidingView
      style={[styles.safe, { backgroundColor: canvasBg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Minimal Identity Banner */}
        <View
          style={[
            styles.identityPill,
            {
              backgroundColor: isDark ? colors.card : '#F2F9FF',
              borderColor: pillBorder,
            },
          ]}
        >
          <View
            style={[
              styles.identityBadge,
              { backgroundColor: isDark ? colors.cardAlt : '#DBEFFE' },
            ]}
          >
            <Bus size={20} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.identityTitle, { color: colors.text }]}
              numberOfLines={1}
            >
              {vanName.trim() || 'College Van'}
            </Text>
            <Text
              style={[styles.identitySub, { color: colors.textMuted }]}
              numberOfLines={1}
            >
              {vehicleNumber.trim() || 'Vehicle No.'} •{' '}
              {Number(totalCapacity) || 0} seats
            </Text>
          </View>
          <CheckCircle2 size={18} color={colors.primary} />
        </View>

        {error ? <ErrorBanner message={error} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}

        {/* Van Configuration Group */}
        <Text style={[styles.groupLabel, { color: colors.textMuted }]}>
          Van Configuration
        </Text>
        <View style={styles.pillStack}>
          {/* Full Pill: Van Name */}
          <PillField
            label="Van Name *"
            value={vanName}
            onChangeText={setVanName}
            placeholder="Sri Balaji College Van #1"
            pillBg={pillBg}
            pillBorder={pillBorder}
          />

          {/* Split Pill: Vehicle Number | Total Seats */}
          <View style={styles.splitRow}>
            <PillField
              label="Vehicle Number *"
              value={vehicleNumber}
              onChangeText={setVehicleNumber}
              placeholder="TN-37-CV-4512"
              autoCapitalize="characters"
              pillBg={pillBg}
              pillBorder={pillBorder}
              containerStyle={styles.splitLeft}
            />
            <PillField
              label="Seat Capacity *"
              value={totalCapacity}
              onChangeText={setTotalCapacity}
              placeholder="18"
              keyboardType="numeric"
              pillBg={pillBg}
              pillBorder={pillBorder}
              containerStyle={styles.splitRight}
            />
          </View>
        </View>

        {/* Owner Contact Group */}
        <Text style={[styles.groupLabel, { color: colors.textMuted, marginTop: spacing.xl }]}>
          Owner Contact (Shown to Students)
        </Text>
        <View style={styles.pillStack}>
          {/* Full Pill: Owner Name */}
          <PillField
            label="Owner Name *"
            value={ownerName}
            onChangeText={setOwnerName}
            placeholder="Owner full name"
            pillBg={pillBg}
            pillBorder={pillBorder}
          />

          {/* Split Pill: Phone | WhatsApp */}
          <View style={styles.splitRow}>
            <PillField
              label="Phone Number *"
              value={ownerPhone}
              onChangeText={setOwnerPhone}
              placeholder="9876543210"
              keyboardType="phone-pad"
              pillBg={pillBg}
              pillBorder={pillBorder}
              containerStyle={styles.splitLeft}
            />
            <PillField
              label="WhatsApp"
              value={ownerWhatsapp}
              onChangeText={setOwnerWhatsapp}
              placeholder="919876543210"
              keyboardType="phone-pad"
              pillBg={pillBg}
              pillBorder={pillBorder}
              containerStyle={styles.splitRight}
            />
          </View>

          {/* Full Pill: Owner Email */}
          <PillField
            label="Owner Email"
            value={ownerEmail}
            onChangeText={setOwnerEmail}
            placeholder="owner@collegevan.demo"
            keyboardType="email-address"
            autoCapitalize="none"
            pillBg={pillBg}
            pillBorder={pillBorder}
          />

          {/* Segmented Pill with Action Cap: UPI ID | ₹ Check */}
          <View style={styles.splitRow}>
            <PillField
              label="Owner UPI ID"
              value={ownerUpiId}
              onChangeText={setOwnerUpiId}
              placeholder="collegevan@okicici"
              autoCapitalize="none"
              pillBg={pillBg}
              pillBorder={pillBorder}
              containerStyle={styles.splitCapLeft}
            />
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleVerifyUpi}
              accessibilityLabel="Verify UPI ID"
              style={[
                styles.splitCapRight,
                { backgroundColor: capBg, borderColor: pillBorder },
              ]}
            >
              <IndianRupee size={19} color={colors.primary} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          {/* Primary Pill Submit Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={busy}
            onPress={() => void handleSave()}
            style={[
              styles.submitPillBtn,
              {
                backgroundColor: colors.primary,
                shadowColor: colors.primary,
              },
              busy && { opacity: 0.7 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitPillText}>Save Settings</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Preferences & Backup */}
        <Text style={[styles.groupLabel, { color: colors.textMuted, marginTop: spacing.xl }]}>
          Preferences & Backup
        </Text>
        <View style={styles.pillStack}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={toggleTheme}
            style={styles.splitRow}
          >
            <View
              style={[
                styles.actionPillLeft,
                { backgroundColor: pillBg, borderColor: pillBorder },
              ]}
            >
              <Text style={[styles.actionLabel, { color: colors.text }]}>
                Appearance
              </Text>
              <Text style={[styles.actionValue, { color: colors.textMuted }]}>
                {isDark ? 'Dark Mode' : 'Light Mode'}
              </Text>
            </View>
            <View
              style={[
                styles.splitCapRight,
                { backgroundColor: capBg, borderColor: pillBorder },
              ]}
            >
              {isDark ? (
                <Moon size={19} color={colors.primary} strokeWidth={2} />
              ) : (
                <Sun size={19} color={colors.primary} strokeWidth={2} />
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => void handleExportSnapshot()}
            style={styles.splitRow}
          >
            <View
              style={[
                styles.actionPillLeft,
                { backgroundColor: pillBg, borderColor: pillBorder },
              ]}
            >
              <Text style={[styles.actionLabel, { color: colors.text }]}>
                Data Backup
              </Text>
              <Text style={[styles.actionValue, { color: colors.textMuted }]}>
                Export JSON Snapshot
              </Text>
            </View>
            <View
              style={[
                styles.splitCapRight,
                { backgroundColor: capBg, borderColor: pillBorder },
              ]}
            >
              <Download size={19} color={colors.primary} strokeWidth={2} />
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PillField({
  label,
  pillBg,
  pillBorder,
  containerStyle,
  ...inputProps
}: TextInputProps & {
  label: string;
  pillBg: string;
  pillBorder: string;
  containerStyle?: object;
}) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        styles.pillBox,
        { backgroundColor: pillBg, borderColor: pillBorder },
        containerStyle,
      ]}
    >
      <Text style={[styles.pillMicroLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
        {...inputProps}
        style={[styles.pillInput, { color: colors.text }, inputProps.style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 112,
  },
  identityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  identityBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  identitySub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 9,
    marginLeft: 8,
  },
  pillStack: {
    gap: 11,
  },
  pillBox: {
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  pillMicroLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 1,
  },
  pillInput: {
    fontSize: 14.5,
    fontWeight: '600',
    paddingVertical: 0,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitLeft: {
    flex: 1,
    borderTopLeftRadius: 29,
    borderBottomLeftRadius: 29,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    paddingHorizontal: 18,
  },
  splitRight: {
    flex: 1,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 29,
    borderBottomRightRadius: 29,
    paddingHorizontal: 18,
  },
  splitCapLeft: {
    flex: 1,
    borderTopLeftRadius: 29,
    borderBottomLeftRadius: 29,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    paddingHorizontal: 20,
  },
  splitCapRight: {
    width: 62,
    height: 58,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 29,
    borderBottomRightRadius: 29,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillLeft: {
    flex: 1,
    height: 58,
    borderTopLeftRadius: 29,
    borderBottomLeftRadius: 29,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  actionValue: {
    fontSize: 13,
    fontWeight: '500',
  },
  submitPillBtn: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  submitPillText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
