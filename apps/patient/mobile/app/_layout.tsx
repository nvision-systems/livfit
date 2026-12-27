import '../global.css';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audiowide_400Regular } from '@expo-google-fonts/audiowide';
import {
  BalooThambi2_400Regular,
  BalooThambi2_500Medium,
  BalooThambi2_600SemiBold,
  BalooThambi2_700Bold,
} from '@expo-google-fonts/baloo-thambi-2';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { isSupabaseConfigured, setSupabaseAuthStorage, supabase } from '@livfit/lib';
import { PortalHost } from '@rn-primitives/portal';
import { Stack, useRouter, useSegments } from 'expo-router';
import { ActivityIndicator, AppState, StatusBar, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDevBypassRole } from '../lib/devAuth';

// Persist Supabase auth sessions across cold app restarts on Android/iOS
setSupabaseAuthStorage(AsyncStorage);

function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const [checking, setChecking] = useState(isSupabaseConfigured);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setChecking(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setHasSession(Boolean(data.session));
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setHasSession(Boolean(session));
    });

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      appStateSub.remove();
    };
  }, []);

  useEffect(() => {
    if (checking) return;

    const topSegment = segments[0];
    const inAuthGroup = topSegment === '(auth)';
    const devRole = getDevBypassRole();

    // Allow __DEV__ quick-login bypass or unconfigured preview mode
    if (devRole) return;
    if (!isSupabaseConfigured) return;

    if (!hasSession && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (hasSession && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [checking, hasSession, segments, router]);

  if (checking) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color="#0B4F33" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Audiowide_400Regular,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    BalooThambi2_400Regular,
    BalooThambi2_500Medium,
    BalooThambi2_600SemiBold,
    BalooThambi2_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color="#0B4F33" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthGate>
        <Stack id={undefined} screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        </Stack>
      </AuthGate>
      <StatusBar barStyle="dark-content" />
      <PortalHost />
    </SafeAreaProvider>
  );
}
