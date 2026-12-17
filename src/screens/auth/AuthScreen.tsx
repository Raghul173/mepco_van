import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GraduationCap, ShieldCheck } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppModal,
  ErrorBanner,
  FormField,
  SuccessBanner,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { radius, spacing } from '../../theme/theme';

type RoleTab = 'student' | 'admin';

export function AuthScreen() {
  const { colors } = useTheme();
  const {
    loginAdmin,
    loginStudentByMobile,
    requestPasswordReset,
    authLoading,
  } = useApp();

  const [roleTab, setRoleTab] = useState<RoleTab>('student');

  // Admin Login fields
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Student Mobile Login field
  const [studentLoginMobile, setStudentLoginMobile] = useState('');

  const [error, setError] = useState<string | null>(null);

  // Forgot password modal (Admin)
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStatus, setForgotStatus] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);

  const switchRole = (next: RoleTab) => {
    setRoleTab(next);
    setError(null);
  };

  const handleAdminLogin = async () => {
    setError(null);
    try {
      await loginAdmin(adminUsername, adminPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleStudentLogin = async () => {
    setError(null);
    try {
      await loginStudentByMobile(studentLoginMobile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access Denied.');
    }
  };

  const handleForgotSubmit = async () => {
    setForgotError(null);
    setForgotStatus(null);
    setForgotBusy(true);
    try {
      await requestPasswordReset(forgotIdentifier, 'admin');
      setForgotStatus(
        `Password reset instructions prepared for ${forgotIdentifier.trim()}.`
      );
    } catch (err) {
      setForgotError(err instanceof Error ? err.message : 'Failed to process request.');
    } finally {
      setForgotBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.pageTitle, { color: colors.text }]}>Login</Text>

          {/* Role Selector: Separate Admin Login & Student Login */}
          <View
            style={[
              styles.roleToggle,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              onPress={() => switchRole('student')}
              style={[
                styles.roleOption,
                roleTab === 'student' && { backgroundColor: colors.primary },
              ]}
            >
              <GraduationCap
                size={18}
                color={roleTab === 'student' ? colors.white : colors.textMuted}
              />
              <Text
                style={[
                  styles.roleText,
                  { color: roleTab === 'student' ? colors.white : colors.textMuted },
                ]}
              >
                Student Login
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => switchRole('admin')}
              style={[
                styles.roleOption,
                roleTab === 'admin' && { backgroundColor: colors.primary },
              ]}
            >
              <ShieldCheck
                size={18}
                color={roleTab === 'admin' ? colors.white : colors.textMuted}
              />
              <Text
                style={[
                  styles.roleText,
                  { color: roleTab === 'admin' ? colors.white : colors.textMuted },
                ]}
              >
                Admin Login
              </Text>
            </TouchableOpacity>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          {roleTab === 'admin' ? (
            <AppCard>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Admin Sign In
              </Text>

              <FormField
                label="Username"
                value={adminUsername}
                onChangeText={setAdminUsername}
                placeholder="Enter admin username"
                autoCapitalize="none"
                required
              />
              <FormField
                label="Password"
                value={adminPassword}
                onChangeText={setAdminPassword}
                placeholder="Enter password"
                secureTextEntry
                required
              />

              <AppButton
                title="Sign In"
                onPress={handleAdminLogin}
                loading={authLoading}
              />

              <TouchableOpacity
                onPress={() => {
                  setForgotIdentifier(adminUsername);
                  setForgotError(null);
                  setForgotStatus(null);
                  setForgotOpen(true);
                }}
                style={styles.linkBtn}
              >
                <Text style={[styles.linkText, { color: colors.secondary }]}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </AppCard>
          ) : (
            <AppCard>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Student Sign In
              </Text>

              <FormField
                label="Mobile Number"
                value={studentLoginMobile}
                onChangeText={setStudentLoginMobile}
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                required
              />

              <AppButton
                title="Sign In"
                onPress={handleStudentLogin}
                variant="secondary"
                loading={authLoading}
              />
            </AppCard>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <AppModal
        visible={forgotOpen}
        title="Reset Admin Password"
        onClose={() => setForgotOpen(false)}
      >
        {forgotError ? <ErrorBanner message={forgotError} /> : null}
        {forgotStatus ? <SuccessBanner message={forgotStatus} /> : null}
        <FormField
          label="Admin Username or Email"
          value={forgotIdentifier}
          onChangeText={setForgotIdentifier}
          autoCapitalize="none"
          required
        />
        <AppButton
          title="Send Reset Instructions"
          onPress={handleForgotSubmit}
          loading={forgotBusy}
        />
      </AppModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    paddingBottom: 40,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  roleToggle: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 4,
    marginBottom: spacing.md,
    gap: 4,
  },
  roleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: radius.sm,
  },
  roleText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  linkBtn: {
    alignSelf: 'center',
    marginTop: spacing.md,
    paddingVertical: 4,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
