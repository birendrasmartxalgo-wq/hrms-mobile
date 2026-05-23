import { Stack, router, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View, Text, AppState, AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import '../src/theme/unistyles.config';
import '../src/perf/markers'; // marks `app:bundle` on module load
import { mark, measure } from '../src/perf/markers';
import { useUnistyles } from 'react-native-unistyles';
import { initDb } from '../src/db/client';
import { useVersionCheck } from '../src/hooks/useVersionCheck';
import { useAuthStore } from '../src/store/useAuthStore';
import { UpgradeRequired } from '../src/components/layout/UpgradeRequired';
import { drainQueue } from '../src/services/offlineQueue';
import { queryClient } from '../src/api/queryClient';

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <RootLayoutInner />
    </QueryClientProvider>
  );
}

function RootLayoutInner() {
  const { isChecking, isUpgradeRequired } = useVersionCheck();
  const { isHydrated, token, hydrate } = useAuthStore();
  const segments = useSegments();
  const appState = useRef(AppState.currentState);
  const { theme } = useUnistyles();
  const isDark = theme.name === 'dark';

  useEffect(() => {
    initDb().catch(console.error);
    hydrate();
  }, []);

  useEffect(() => {
    if (isHydrated && !isChecking) {
      mark('app:tti');
      const ms = measure('app:bundle→tti', 'app:bundle', 'app:tti');
      if (ms !== null) console.log(`[perf] cold start TTI: ${ms}ms`);
    }
  }, [isHydrated, isChecking]);

  // Drain offline queue when app comes to foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        drainQueue().catch((e) => console.warn('drainQueue failed', e));
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const onLogin = segments[0] === 'login';
    if (!token && !onLogin) {
      router.replace('/login');
    } else if (token && onLogin) {
      router.replace('/(tabs)');
    }
  }, [token, isHydrated, segments]);

  if (isChecking || !isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.colors.bg,
        }}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <NavigationBar style={isDark ? 'light' : 'dark'} />
        <Text style={{ color: theme.colors.text }}>Checking version...</Text>
      </View>
    );
  }

  if (isUpgradeRequired) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <NavigationBar style={isDark ? 'light' : 'dark'} />
        <UpgradeRequired />
      </>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.bg },
          headerStyle: { backgroundColor: theme.colors.bg },
          headerTintColor: theme.colors.text,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen
          name="notifications"
          options={{ headerShown: true, presentation: 'modal' }}
        />
        <Stack.Screen name="chat/[id]" options={{ headerShown: true, title: 'Chat' }} />
        <Stack.Screen
          name="chat/group-info"
          options={{ headerShown: true, title: 'Group info' }}
        />
        <Stack.Screen name="tasks" options={{ headerShown: true, title: 'Tasks' }} />
        <Stack.Screen name="leaves" options={{ headerShown: true, title: 'Leaves' }} />
        <Stack.Screen name="profile" options={{ headerShown: true, title: 'Profile' }} />
        <Stack.Screen name="documents" options={{ headerShown: true, title: 'My Documents' }} />
        <Stack.Screen name="holidays" options={{ headerShown: true, title: 'Holidays' }} />
        <Stack.Screen name="team" options={{ headerShown: true, title: 'My Team' }} />
        <Stack.Screen name="help" options={{ headerShown: true, title: 'Help & Support' }} />
        <Stack.Screen name="approvals" options={{ headerShown: true, title: 'Approvals' }} />
        <Stack.Screen name="employees" options={{ headerShown: true, title: 'Employees' }} />
        <Stack.Screen name="enroll" options={{ headerShown: true, title: 'Enroll Employee' }} />
        <Stack.Screen
          name="salary-config"
          options={{ headerShown: true, title: 'Salary Config' }}
        />
        <Stack.Screen
          name="announcements"
          options={{ headerShown: true, title: 'Announcements' }}
        />
        <Stack.Screen
          name="payroll"
          options={{ headerShown: true, title: 'Salary Slips' }}
        />
        <Stack.Screen
          name="profile-edit"
          options={{ headerShown: true, title: 'Edit Profile' }}
        />
        <Stack.Screen
          name="change-password"
          options={{ headerShown: true, title: 'Change Password' }}
        />
      </Stack>
    </>
  );
}
