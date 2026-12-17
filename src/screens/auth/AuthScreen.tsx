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
import { spacing } from '../../theme/theme';

const HERO_PURPLE = '#6D28D9';
const SHEET_BG = '#EAF5FF';

export function AuthScreen() {
  const insets = useSafeAreaInsets();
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

  return (
    <View style={[styles.root, { backgroundColor: HERO_PURPLE }]}>
      <StatusBar barStyle="light-content" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Purple Header with subtle layered geometric shapes */}
          <View style={[styles.header, { paddingTop: Math.max(insets.top + 34, 58) }]}>
            <View style={styles.shapeOne} />
            <View style={styles.shapeTwo} />
            <View style={styles.shapeThree} />

            <Text style={styles.heroTitle}>SIGN IN!</Text>
            <Text style={styles.heroSub}>To get started!</Text>
          </View>

          {/* Rounded Light Sheet Container */}
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom + 28, 40) },
            ]}
          >
            {error ? (
              <View style={{ marginBottom: spacing.md }}>
                <ErrorBanner message={error} />
              </View>
            ) : null}

            <View style={styles.formStack}>
              <View style={styles.inputCard}>
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Username"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  style={styles.input}
                />
              </View>

              <View style={styles.inputCard}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSignIn()}
                  style={styles.input}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  style={styles.eyeBtn}
                >
                  {showPassword ? (
                    <EyeOff size={20} color="#9CA3AF" />
                  ) : (
                    <Eye size={20} color="#9CA3AF" />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={authLoading}
                onPress={() => void handleSignIn()}
                style={[styles.signInBtn, authLoading && { opacity: 0.7 }]}
              >
                {authLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.signInText}>Sign In</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  header: {
    minHeight: 225,
    paddingHorizontal: 30,
    paddingBottom: 38,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    position: 'relative',
  },
  shapeOne: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    top: -45,
    left: -35,
    transform: [{ rotate: '28deg' }],
  },
  shapeTwo: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    top: 30,
    right: -40,
    transform: [{ rotate: '-22deg' }],
  },
  shapeThree: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    bottom: -25,
    left: '36%',
    transform: [{ rotate: '42deg' }],
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  heroSub: {
    color: '#E0F2FE',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 6,
  },
  sheet: {
    flex: 1,
    backgroundColor: SHEET_BG,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 28,
    paddingTop: 46,
  },
  formStack: {
    gap: 18,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    height: 56,
    paddingHorizontal: 18,
    shadowColor: '#142B4A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#172033',
    fontWeight: '500',
  },
  eyeBtn: {
    paddingLeft: 10,
  },
  signInBtn: {
    backgroundColor: HERO_PURPLE,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    shadowColor: HERO_PURPLE,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  signInText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
