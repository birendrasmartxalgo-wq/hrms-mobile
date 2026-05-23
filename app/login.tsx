/**
 * Login — ported from design_screen/screens-a.jsx:24-89.
 *
 * The logic (Eden Treaty `auth.login.post`, useAuthStore.login, router.replace)
 * is unchanged from M2; only the UI surface is rebuilt to match the prototype:
 * gradient hero card with "Sx" logo, email/password fields with leading icons,
 * password-visibility toggle, forgot-password link, SSO secondary button,
 * contact-HR footer.
 */
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../src/components/core/Icon';
import { useAuthStore } from '../src/store/useAuthStore';
import { api } from '../src/api/client';

export default function LoginScreen() {
  const [email, setEmail] = useState('admin@smartxalgo.com');
  const [password, setPassword] = useState('Pass@123');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const { theme } = useUnistyles();
  const login = useAuthStore((s) => s.login);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const { data, error: apiError } = await api.post('/auth/login', {
        email: email.trim(),
        password,
      });
      if (apiError || !data) {
        setError(
          (apiError as any)?.value?.message || 'Login failed. Check your credentials.',
        );
        return;
      }
      const payload = data as any;
      await login(payload.token, payload.refreshToken, payload.user);
      router.replace('/(tabs)');
    } catch {
      setError('A network error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = () => {
    // Wire to the OTP flow once a /forgot-password screen ships.
    setError(
      'Contact HR to reset your password — in-app reset is not yet available on mobile.',
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient
        colors={[theme.colors.primary50, theme.colors.bg]}
        locations={[0, 0.4]}
        style={styles.gradient}
      >
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.kb}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.heroWrap}>
                <LinearGradient
                  colors={[...theme.gradients.brand]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.logo}
                >
                  <Text style={styles.logoText}>Sx</Text>
                </LinearGradient>
                <Text style={styles.title}>SmartX HRMS</Text>
                <Text style={styles.subtitle}>Sign in to your workplace</Text>
              </View>

              <View style={styles.form}>
                <FieldLabel>Email</FieldLabel>
                <View style={styles.inputWrap}>
                  <Icon name="mail" size={18} color={theme.colors.textSoft} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@company.com"
                    placeholderTextColor={theme.colors.textSoft}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                  />
                </View>

                <FieldLabel>Password</FieldLabel>
                <View style={styles.inputWrap}>
                  <Icon name="lock" size={18} color={theme.colors.textSoft} />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    placeholderTextColor={theme.colors.textSoft}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                  />
                  <Pressable
                    onPress={() => setShowPassword((s) => !s)}
                    hitSlop={8}
                    style={styles.eyeBtn}
                  >
                    <Icon
                      name="eye"
                      size={18}
                      color={showPassword ? theme.colors.primary : theme.colors.textSoft}
                    />
                  </Pressable>
                </View>

                <Pressable onPress={handleForgot} hitSlop={6} style={styles.forgotWrap}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Pressable>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <Pressable
                  onPress={handleLogin}
                  disabled={isLoading}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && styles.primaryBtnPressed,
                    isLoading && styles.primaryBtnDisabled,
                  ]}
                >
                  {isLoading ? (
                    <ActivityIndicator color={theme.colors.onPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Sign In</Text>
                  )}
                </Pressable>

                <View style={styles.dividerRow}>
                  <View style={styles.divider} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.divider} />
                </View>

                <Pressable
                  onPress={() => setError('SSO is not yet enabled.')}
                  style={({ pressed }) => [
                    styles.ssoBtn,
                    pressed && styles.ssoBtnPressed,
                  ]}
                >
                  <Icon name="target" size={18} color={theme.colors.primary} />
                  <Text style={styles.ssoBtnText}>Continue with SSO</Text>
                </Pressable>
              </View>

              <View style={styles.footer}>
                <Text style={styles.footerText}>
                  New employee? <Text style={styles.footerLink}>Contact HR</Text>
                </Text>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

const styles = StyleSheet.create((theme) => ({
  gradient: { flex: 1 },
  safe: { flex: 1 },
  kb: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 24,
  },

  heroWrap: {
    alignItems: 'center',
    marginTop: 40,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.primary,
  },
  logoText: {
    color: theme.colors.onPrimary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginTop: 20,
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textMuted,
    marginTop: 6,
  },

  form: { marginTop: 36 },

  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    marginBottom: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: theme.colors.text,
    paddingVertical: 0,
  },
  eyeBtn: {
    padding: 4,
  },

  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: -8,
    marginBottom: 18,
  },
  forgotText: {
    fontSize: 13,
    color: theme.colors.primary,
    fontWeight: '600',
  },

  errorText: {
    color: theme.colors.danger,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },

  primaryBtn: {
    height: 52,
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.primary,
  },
  primaryBtnPressed: { opacity: theme.opacity.pressed },
  primaryBtnDisabled: { opacity: theme.opacity.disabled },
  primaryBtnText: {
    color: theme.colors.onPrimary,
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.2,
  },

  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerText: {
    fontSize: 12,
    color: theme.colors.textSoft,
    fontWeight: '600',
  },

  ssoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
  },
  ssoBtnPressed: { opacity: theme.opacity.pressed },
  ssoBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
  },

  footer: {
    marginTop: 'auto',
    alignItems: 'center',
    paddingTop: 32,
  },
  footerText: {
    fontSize: 12,
    color: theme.colors.textSoft,
  },
  footerLink: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
}));
