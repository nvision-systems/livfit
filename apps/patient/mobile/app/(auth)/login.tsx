import React, { useState } from 'react';
import { isSupabaseConfigured, ROLE_MESSAGE_COLORS, supabase } from '@livfit/lib';
import { useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LiverCareIcon } from '../../components/ui/LiverCareIcon';
import { ROLE_PALETTES } from '../../constants/palette';
import { setDevBypassRole } from '../../lib/devAuth';
import { MOBILE_LOGO_FONT } from '../../lib/locale';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const palette = ROLE_PALETTES.recipient;

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Required', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        router.replace('/(tabs)');
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        Alert.alert('Sign in failed', error.message);
        return;
      }
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profile && profile.onboarding_completed === false) {
          router.replace('/onboarding/setup');
          return;
        }
      }
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Subtle liver-care corner accents */}
      <View style={[styles.accentTopRight, { pointerEvents: 'none' }]}>
        <LiverCareIcon size={210} color={palette.primary} />
      </View>
      <View style={[styles.accentBottomLeft, { pointerEvents: 'none' }]}>
        <LiverCareIcon size={190} color={palette.primary} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Heading */}
          <View style={styles.headingWrap}>
            <View style={styles.brandRow}>
              <LiverCareIcon size={68} />
              <Text style={[styles.brandText, { color: palette.mutedForeground, fontFamily: MOBILE_LOGO_FONT }]}>
                LIVFIT CARE
              </Text>
            </View>
            <Text style={[styles.title, { color: palette.primary }]}>Welcome</Text>
            <Text style={[styles.title, { color: palette.primary }]}>Back</Text>
          </View>

          {/* Underline Form Fields */}
          <View style={styles.form}>
            <View style={[styles.inputWrap, { borderBottomColor: palette.input }]}>
              <TextInput
                style={styles.input}
                placeholder="name@example.com"
                placeholderTextColor="#94A39A"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </View>

            <View style={[styles.inputRow, { borderBottomColor: palette.input }]}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Password"
                placeholderTextColor="#94A39A"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="password"
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
                hitSlop={8}
              >
                {showPassword ? (
                  <EyeOff size={18} color="#6B7C73" />
                ) : (
                  <Eye size={18} color="#6B7C73" />
                )}
              </Pressable>
              <Pressable
                onPress={() => router.push('/(auth)/forgot-password')}
                hitSlop={8}
              >
                <Text style={[styles.forgotText, { color: palette.primary }]}>Forgot?</Text>
              </Pressable>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              onPress={handleLogin}
              disabled={loading}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: palette.primary, opacity: pressed || loading ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {loading ? 'Signing in...' : 'Sign in'}
              </Text>
            </Pressable>

            <Text style={[styles.orText, { color: palette.mutedForeground }]}>or</Text>

            <Pressable
              onPress={() =>
                Alert.alert(
                  'Google Sign-In',
                  'Configure Google OAuth in Supabase Auth to enable this button.'
                )
              }
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: palette.secondary,
                  borderColor: palette.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: palette.primary }]}>
                Sign in with Google
              </Text>
            </Pressable>
          </View>

          {/* Footer Link */}
          <Pressable
            onPress={() => router.push('/(auth)/signup')}
            style={styles.footerLink}
          >
            <Text style={[styles.footerText, { color: palette.mutedForeground }]}>
              Create account?{' '}
              <Text style={[styles.footerBold, { color: palette.primary }]}>Sign up</Text>
            </Text>
          </Pressable>

          {/* Dev-only quick role logins (automatically stripped in release builds) */}
          {__DEV__ && (
            <View style={[styles.devWrap, { borderTopColor: palette.border }]}>
              <Text style={[styles.devLabel, { color: palette.mutedForeground }]}>
                DEV QUICK LOGIN
              </Text>
              <View style={styles.devRow}>
                <Pressable
                  onPress={() => {
                    setDevBypassRole('recipient');
                    router.replace('/(tabs)');
                  }}
                  style={[
                    styles.devBtn,
                    {
                      backgroundColor: ROLE_MESSAGE_COLORS.recipient.bg,
                      borderColor: ROLE_MESSAGE_COLORS.recipient.border,
                    },
                  ]}
                >
                  <Text style={[styles.devBtnText, { color: ROLE_MESSAGE_COLORS.recipient.text }]}>
                    Recipient
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setDevBypassRole('donor');
                    router.replace('/(tabs)');
                  }}
                  style={[
                    styles.devBtn,
                    {
                      backgroundColor: ROLE_MESSAGE_COLORS.donor.bg,
                      borderColor: ROLE_MESSAGE_COLORS.donor.border,
                    },
                  ]}
                >
                  <Text style={[styles.devBtnText, { color: ROLE_MESSAGE_COLORS.donor.text }]}>
                    Donor
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flex: {
    flex: 1,
  },
  accentTopRight: {
    position: 'absolute',
    right: -40,
    top: -40,
    opacity: 0.08,
  },
  accentBottomLeft: {
    position: 'absolute',
    bottom: -48,
    left: -48,
    opacity: 0.08,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  headingWrap: {
    marginBottom: 42,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  brandText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2.2,
  },
  title: {
    fontSize: 36,
    fontWeight: '600',
    lineHeight: 42,
    letterSpacing: -0.6,
  },
  form: {
    gap: 26,
  },
  inputWrap: {
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  input: {
    paddingVertical: 4,
    fontSize: 16,
    color: '#0F172A',
  },
  eyeBtn: {
    marginRight: 12,
    padding: 4,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    marginTop: 38,
    gap: 14,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  orText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  footerLink: {
    marginTop: 28,
    alignItems: 'center',
    paddingVertical: 8,
  },
  footerText: {
    fontSize: 13,
  },
  footerBold: {
    fontWeight: '700',
  },
  devWrap: {
    marginTop: 28,
    borderTopWidth: 1,
    paddingTop: 18,
  },
  devLabel: {
    marginBottom: 12,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  devRow: {
    flexDirection: 'row',
    gap: 12,
  },
  devBtn: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 10,
  },
  devBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
