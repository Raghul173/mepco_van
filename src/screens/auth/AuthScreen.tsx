import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bus, Eye, EyeOff } from 'lucide-react-native';
import { ErrorBanner } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme/theme';

export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const { loginAdmin, authLoading } = useApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setError(null);
    try {
      await loginAdmin(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const canvasBg = isDark ? '#0B192C' : '#FFFFFF';
  const pillBg = isDark ? '#1B355B' : '#EDF7FF';
  const pillBorder = isDark ? '#274C7E' : '#CBE7FF';
  const inputText = isDark ? '#F1F5F9' : '#0F172A';
  const placeholderColor = isDark ? '#94A3B8' : '#64748B';
  const btnBg = isDark ? '#0EA5E9' : '#0284C7';
  const welcomeBlue = isDark ? '#38BDF8' : '#0284C7';
  const badgeBg = isDark ? '#1B355B' : '#E0F2FE';

  return (
    <View style={[styles.root, { backgroundColor: canvasBg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: Math.max(insets.top + 24, 48),
              paddingBottom: Math.max(insets.bottom + 24, 40),
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.welcomeHeader}>
            <View style={[styles.iconBadge, { backgroundColor: badgeBg }]}>
              <Bus size={28} color={welcomeBlue} />
            </View>
            <Text style={[styles.welcomeTitle, { color: welcomeBlue }]}>
              Welcome back
            </Text>
            <Text style={[styles.welcomeSub, { color: placeholderColor }]}>
              Sign in to continue
            </Text>
          </View>

          <View style={styles.formWrap}>
            {error ? (
              <View style={{ marginBottom: spacing.md }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            {/* Row 1: Full-Pill Username Input */}
            <View
              style={[
                styles.pillField,
                { backgroundColor: pillBg, borderWidth: 1, borderColor: pillBorder },
              ]}
            >
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Username"
                placeholderTextColor={placeholderColor}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                style={[styles.inputText, { color: inputText }]}
              />
            </View>

            {/* Row 2: Segmented Pill Password + Eye Toggle */}
            <View style={styles.splitRow}>
              <View
                style={[
                  styles.splitLeft,
                  { backgroundColor: pillBg, borderWidth: 1, borderColor: pillBorder },
                ]}
              >
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor={placeholderColor}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSignIn()}
                  style={[styles.inputText, { color: inputText }]}
                />
              </View>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setShowPassword((prev) => !prev)}
                style={[
                  styles.splitRightCap,
                  { backgroundColor: pillBg, borderWidth: 1, borderColor: pillBorder },
                ]}
              >
                {showPassword ? (
                  <EyeOff size={19} color={placeholderColor} />
                ) : (
                  <Eye size={19} color={placeholderColor} />
                )}
              </TouchableOpacity>
            </View>

            {/* Row 3: Solid Pill Sign In Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={authLoading}
              onPress={() => void handleSignIn()}
              style={[
                styles.submitPillBtn,
                { backgroundColor: btnBg },
                authLoading && { opacity: 0.7 },
              ]}
            >
              {authLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitPillText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const PILL_RADIUS = 29;
const SEAM_RADIUS = 6;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  welcomeHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  welcomeTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  welcomeSub: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 6,
  },
  formWrap: {
    gap: 14,
  },
  pillField: {
    height: 58,
    borderRadius: PILL_RADIUS,
    paddingHorizontal: 22,
    justifyContent: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  splitLeft: {
    flex: 1,
    height: 58,
    borderTopLeftRadius: PILL_RADIUS,
    borderBottomLeftRadius: PILL_RADIUS,
    borderTopRightRadius: SEAM_RADIUS,
    borderBottomRightRadius: SEAM_RADIUS,
    paddingLeft: 22,
    paddingRight: 16,
    justifyContent: 'center',
  },
  splitRightCap: {
    width: 66,
    height: 58,
    borderTopLeftRadius: SEAM_RADIUS,
    borderBottomLeftRadius: SEAM_RADIUS,
    borderTopRightRadius: PILL_RADIUS,
    borderBottomRightRadius: PILL_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputText: {
    fontSize: 15,
    fontWeight: '500',
  },
  submitPillBtn: {
    height: 58,
    borderRadius: PILL_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitPillText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
