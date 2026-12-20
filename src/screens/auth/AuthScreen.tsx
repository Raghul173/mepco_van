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
import { Eye, EyeOff } from 'lucide-react-native';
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

  const canvasBg = isDark ? '#0D1428' : '#FFFFFF';
  const pillBg = isDark ? '#1E2C52' : '#EEF1F4';
  const inputText = isDark ? '#F1F5F9' : '#111827';
  const placeholderColor = isDark ? '#94A3B8' : '#6B7280';
  const btnBg = isDark ? '#6D28D9' : '#111113';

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
          <View style={styles.formWrap}>
            {error ? (
              <View style={{ marginBottom: spacing.md }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            {/* Row 1: Full-Pill Username Input */}
            <View style={[styles.pillField, { backgroundColor: pillBg }]}>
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
              <View style={[styles.splitLeft, { backgroundColor: pillBg }]}>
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
                style={[styles.splitRightCap, { backgroundColor: pillBg }]}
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
