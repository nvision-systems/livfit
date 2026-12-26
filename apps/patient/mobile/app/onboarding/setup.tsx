import React, { useState } from 'react';
import { isSupabaseConfigured, ROLE_MESSAGE_COLORS, supabase } from '@livfit/lib';
import { useRouter } from 'expo-router';
import { Check, HeartHandshake, Leaf } from 'lucide-react-native';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateInput } from '../../components/ui/DateInput';

type PatientRole = 'recipient' | 'donor';

export default function OnboardingSetupScreen() {
  const router = useRouter();
  const [role, setRole] = useState<PatientRole>('recipient');
  const [surgeryDate, setSurgeryDate] = useState('');
  const [saving, setSaving] = useState(false);

  const isDonor = role === 'donor';
  const accentHex = isDonor ? ROLE_MESSAGE_COLORS.donor.badgeBg : ROLE_MESSAGE_COLORS.recipient.badgeBg;

  const handleContinue = async () => {
    const trimmedDate = surgeryDate.trim();
    if (trimmedDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      Alert.alert('Invalid date', 'Use YYYY-MM-DD format (e.g. 2026-11-12).');
      return;
    }

    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { error } = await supabase
            .from('profiles')
            .update({
              role,
              surgery_date: trimmedDate || null,
              onboarding_completed: true,
            })
            .eq('id', userData.user.id);
          if (error) {
            Alert.alert('Error', error.message);
            return;
          }
        }
      }
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save setup.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      className={isDonor ? 'flex-1 bg-background role-donor' : 'flex-1 bg-background role-recipient'}
      edges={['top', 'bottom']}
    >
      {/* Subtle botanical accent */}
      <View
        className="pointer-events-none absolute -right-10 -top-10 opacity-15"
        style={{ transform: [{ rotate: '-28deg' }] }}
      >
        <Leaf size={200} color={accentHex} fill={accentHex} strokeWidth={1} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center px-8 py-12"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="mb-10 gap-2">
            <Text className="text-[32px] font-medium leading-tight tracking-tight text-primary">
              Tell us about you
            </Text>
            <Text className="text-[15px] leading-6 text-muted-foreground">
              Choose your role so we can tailor your nutrition targets, workouts, and theme.
            </Text>
          </View>

          {/* Role Selector Cards */}
          <View className="gap-3.5">
            {(
              [
                {
                  id: 'recipient' as const,
                  title: 'Recipient',
                  subtitle: 'Preparing for or recovering after liver transplant',
                },
                {
                  id: 'donor' as const,
                  title: 'Donor',
                  subtitle: 'Supporting a transplant through living liver donation',
                },
              ]
            ).map((option) => {
              const selected = role === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setRole(option.id)}
                  className={
                    selected
                      ? 'flex-row items-center gap-4 rounded-2xl border-2 border-primary bg-secondary p-5'
                      : 'flex-row items-center gap-4 rounded-2xl border border-border bg-card p-5'
                  }
                >
                  <View
                    className="h-11 w-11 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor:
                        option.id === 'donor'
                          ? 'rgba(15, 92, 92, 0.12)'
                          : 'rgba(11, 79, 51, 0.12)',
                    }}
                  >
                    <HeartHandshake
                      size={22}
                      color={option.id === 'donor' ? ROLE_MESSAGE_COLORS.donor.badgeBg : ROLE_MESSAGE_COLORS.recipient.badgeBg}
                    />
                  </View>

                  <View className="flex-1 gap-0.5">
                    <Text className="text-base font-bold text-foreground">
                      {option.title}
                    </Text>
                    <Text className="text-xs leading-4 text-muted-foreground">
                      {option.subtitle}
                    </Text>
                  </View>

                  <View
                    className={
                      selected
                        ? 'h-6 w-6 items-center justify-center rounded-full bg-primary'
                        : 'h-6 w-6 rounded-full border border-border'
                    }
                  >
                    {selected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Optional Surgery Date */}
          <View className="mt-8 gap-2">
            <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Surgery date (optional)
            </Text>
            <DateInput
              value={surgeryDate}
              onChange={setSurgeryDate}
              label="Surgery date"
            />
          </View>

          {/* CTA */}
          <View className="mt-10">
            <Pressable
              onPress={handleContinue}
              disabled={saving}
              className="h-12 items-center justify-center rounded-full bg-primary active:opacity-85"
            >
              <Text className="text-[15px] font-semibold text-primary-foreground">
                {saving ? 'Saving...' : 'Continue to dashboard'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
