import React from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MessageCircle, Phone, User } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { VanSettings } from '../types/domain';
import { radius, spacing } from '../theme/theme';
import { AppCard } from './ui';

export function ContactOwnerCard({ settings }: { settings: VanSettings | null }) {
  const { colors } = useTheme();
  if (!settings) return null;

  const handleCall = async () => {
    const cleanPhone = settings.ownerPhone.replace(/[^\d+]/g, '');
    const url = `tel:${cleanPhone}`;
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Owner Phone', `Call ${settings.ownerName} at ${settings.ownerPhone}`);
    }
  };

  const handleWhatsapp = async () => {
    const num = settings.ownerWhatsapp.replace(/\D/g, '');
    const url = `https://wa.me/${num}?text=${encodeURIComponent(
      `Hello ${settings.ownerName}, regarding ${settings.vanName} service.`
    )}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('WhatsApp', `Message ${settings.ownerName} on WhatsApp: +${num}`);
    }
  };

  return (
    <AppCard>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: colors.cardAlt }]}>
          <User size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{settings.ownerName}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            Van Owner • {settings.vanName} ({settings.vehicleNumber})
          </Text>
          <Text style={[styles.phone, { color: colors.secondary }]}>+91 {settings.ownerPhone}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          onPress={handleCall}
          style={[styles.btn, { backgroundColor: colors.primary }]}
        >
          <Phone size={16} color={colors.white} />
          <Text style={[styles.btnText, { color: colors.white }]}>Call Owner</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleWhatsapp}
          style={[styles.btn, { backgroundColor: colors.accent }]}
        >
          <MessageCircle size={16} color={colors.white} />
          <Text style={[styles.btnText, { color: colors.white }]}>WhatsApp</Text>
        </TouchableOpacity>
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
  },
  phone: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: radius.md,
  },
  btnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
