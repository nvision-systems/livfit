import React, { useState } from 'react';
import {
  DEFAULT_COUNTRY_CODE,
  isSupabaseConfigured,
  isValidEmail,
  isValidPhone,
  normalizePhone,
  ROLE_MESSAGE_COLORS,
  supabase,
} from '@livfit/lib';
import { useRouter } from 'expo-router';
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
import { CountryCodePicker } from '../../components/ui/CountryCodePicker';
import { LiverCareIcon } from '../../components/ui/LiverCareIcon';
import { ROLE_PALETTES } from '../../constants/palette';
import { MOBILE_LOGO_FONT } from '../../lib/locale';

export default function SignupScreen() {
  const router = useRouter();
  const [role, setRole] = useState<'recipient' | 'donor'>('recipient');
  const [name, setName] = useState('');
  const [phoneCode, setPhoneCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState('');
  const [emergencyCode, setEmergencyCode] = useState(DEFAULT_COUNTRY_CODE);
  const [emergencyContact, setEmergencyContact] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const palette = ROLE_PALETTES[role];

  const handleSignup = async () => {
    if (!name.trim() || !phone.trim() || !emergencyContact.trim() || !email.trim() || !password || !confirmPassword) {
      Alert.alert('Required', 'Please fill in all required fields.');
      return;
    }
    if (!isValidEmail(email)) {
      Alert.alert('Invalid email', 'Please enter a valid email address.');
      return;
    }
    const normalizedPhone = normalizePhone(phone, phoneCode);
    const normalizedEmergency = normalizePhone(emergencyContact, emergencyCode);
    if (!isValidPhone(normalizedPhone) || !isValidPhone(normalizedEmergency)) {
      Alert.alert('Invalid number', 'Please enter valid contact and emergency contact numbers (7–15 digits).');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        router.replace('/onboarding/setup');
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            role,
            phone: normalizedPhone,
            emergency_contact: normalizedEmergency,
          },
        },
      });
      if (error) {
        Alert.alert('Sign up failed', error.message);
        return;
      }
      if (data.session) {
        router.replace('/onboarding/setup');
      } else {
        Alert.alert(
          'Account created',
          'Please confirm your email link, then sign in to continue.'
        );
        router.replace('/(auth)/login');
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to create account.');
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
            <Text style={[styles.title, { color: palette.primary }]}>Create</Text>
            <Text style={[styles.title, { color: palette.primary }]}>Account</Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.roleRow}>
              {(['recipient', 'donor'] as const).map((option) => {
                const active = role === option;
                const colors = ROLE_MESSAGE_COLORS[option];
                return (
                  <Pressable
                    key={option}
                    onPress={() => setRole(option)}
                    style={[
                      styles.roleBtn,
                      {
                        backgroundColor: active ? colors.badgeBg : 'transparent',
                        borderColor: active ? colors.badgeBg : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleBtnText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.inputWrap, { borderBottomColor: palette.input }]}>
              <TextInput
                style={styles.input}
                placeholder="Your name"
                placeholderTextColor="#94A39A"
                value={name}
                onChangeText={setName}
                autoComplete="name"
              />
            </View>

            <View style={[styles.phoneRow, { borderBottomColor: palette.input }]}>
              <CountryCodePicker value={phoneCode} onChange={setPhoneCode} />
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Contact number (e.g. 9876543210) *"
                placeholderTextColor="#94A39A"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
              />
            </View>

            <View style={[styles.phoneRow, { borderBottomColor: palette.input }]}>
              <CountryCodePicker value={emergencyCode} onChange={setEmergencyCode} />
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Emergency contact (e.g. 9876500000) *"
                placeholderTextColor="#94A39A"
                value={emergencyContact}
                onChangeText={setEmergencyContact}
                keyboardType="phone-pad"
              />
            </View>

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

            <View style={[styles.inputWrap, { borderBottomColor: palette.input }]}>
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor="#94A39A"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="new-password"
              />
            </View>

            <View style={[styles.inputWrap, { borderBottomColor: palette.input }]}>
              <TextInput
                style={styles.input}
                placeholder="Confirm password"
                placeholderTextColor="#94A39A"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoComplete="new-password"
              />
            </View>
          </View>

          {/* Primary Action */}
          <View style={styles.actions}>
            <Pressable
              onPress={handleSignup}
              disabled={loading}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: palette.primary, opacity: pressed || loading ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {loading ? 'Creating account...' : 'Sign up'}
              </Text>
            </Pressable>
          </View>

          {/* Footer Link */}
          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            style={styles.footerLink}
          >
            <Text style={[styles.footerText, { color: palette.mutedForeground }]}>
              Back to{' '}
              <Text style={[styles.footerBold, { color: palette.primary }]}>Sign in</Text>
            </Text>
          </Pressable>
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
    paddingVertical: 40,
  },
  headingWrap: {
    marginBottom: 34,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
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
    gap: 22,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleBtn: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  inputWrap: {
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  input: {
    paddingVertical: 4,
    fontSize: 16,
    color: '#0F172A',
  },
  actions: {
    marginTop: 34,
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
  footerLink: {
    marginTop: 26,
    alignItems: 'center',
    paddingVertical: 8,
  },
  footerText: {
    fontSize: 13,
  },
  footerBold: {
    fontWeight: '700',
  },
});
