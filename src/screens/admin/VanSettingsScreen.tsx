import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Database, Download } from 'lucide-react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  AppButton,
  AppCard,
  ErrorBanner,
  FormField,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { getDataService } from '../../services/serviceRegistry';
import { spacing } from '../../theme/theme';

export function VanSettingsScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, vanSettings, refreshSettings, notifyDataChanged } = useApp();

  const [vanName, setVanName] = useState(vanSettings?.vanName ?? '');
  const [vehicleNumber, setVehicleNumber] = useState(vanSettings?.vehicleNumber ?? '');
  const [totalCapacity, setTotalCapacity] = useState(String(vanSettings?.totalCapacity ?? 18));
  const [ownerName, setOwnerName] = useState(vanSettings?.ownerName ?? '');
  const [ownerPhone, setOwnerPhone] = useState(vanSettings?.ownerPhone ?? '');
  const [ownerWhatsapp, setOwnerWhatsapp] = useState(vanSettings?.ownerWhatsapp ?? '');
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
      setSuccessMsg('Owner & Van settings updated.');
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
      Alert.alert('Export Error', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>Owner Settings</Text>

        {error ? <ErrorBanner message={error} /> : null}
        {successMsg ? <SuccessBanner message={successMsg} /> : null}

        <AppCard style={{ marginTop: spacing.md, marginBottom: spacing.md }}>
          <Text style={[styles.secHead, { color: colors.text }]}>
            Van Configuration
          </Text>
          <FormField label="Van Name" value={vanName} onChangeText={setVanName} required />
          <FormField
            label="Vehicle Number"
            value={vehicleNumber}
            onChangeText={setVehicleNumber}
            required
          />
          <FormField
            label="Total Seat Capacity"
            value={totalCapacity}
            onChangeText={setTotalCapacity}
            keyboardType="numeric"
            required
          />
        </AppCard>

        <AppCard style={{ marginBottom: spacing.md }}>
          <Text style={[styles.secHead, { color: colors.text }]}>
            Owner Contact Information (Shown to Students)
          </Text>
          <FormField label="Owner Name" value={ownerName} onChangeText={setOwnerName} required />
          <FormField
            label="Owner Phone Number"
            value={ownerPhone}
            onChangeText={setOwnerPhone}
            keyboardType="phone-pad"
            required
          />
          <FormField
            label="WhatsApp Number (with country code)"
            value={ownerWhatsapp}
            onChangeText={setOwnerWhatsapp}
            keyboardType="phone-pad"
          />
          <FormField
            label="Owner Email"
            value={ownerEmail}
            onChangeText={setOwnerEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <FormField
            label="Owner UPI ID (for student payments)"
            value={ownerUpiId}
            onChangeText={setOwnerUpiId}
            autoCapitalize="none"
          />
          <AppButton title="Save Owner Settings" loading={busy} onPress={handleSave} />
        </AppCard>

        <AppCard style={{ marginBottom: spacing.md }}>
          <Text style={[styles.secHead, { color: colors.text }]}>Appearance</Text>
          <View style={styles.switchRow}>
            <Text style={{ color: colors.text, fontSize: 14, flex: 1 }}>
              Dark Theme Mode
            </Text>
            <Switch value={isDark} onValueChange={toggleTheme} />
          </View>
        </AppCard>

        <AppCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Database size={18} color={colors.primary} />
            <Text style={[styles.secHead, { color: colors.text, marginBottom: 0 }]}>
              Data Backup Export
            </Text>
          </View>
          <AppButton
            title="Export JSON Data Snapshot"
            variant="outline"
            icon={<Download size={16} color={colors.primary} />}
            onPress={handleExportSnapshot}
          />
        </AppCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: '800' },
  secHead: { fontSize: 16, fontWeight: '700', marginBottom: spacing.md },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
});
