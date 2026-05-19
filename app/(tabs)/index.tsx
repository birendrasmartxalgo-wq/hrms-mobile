import { View, Text, Pressable } from 'react-native';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native-unistyles';
import { NativeButton } from '../../src/components/core/NativeButton';
import { GlassContainer } from '../../src/components/core/GlassContainer';
import { Icon, type IconName } from '../../src/components/core/Icon';
import { useAuthStore } from '../../src/store/useAuthStore';
import { unreadCount } from '../../src/services/notificationsApi';

function BellIcon({ count }: { count: number }) {
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      style={styles.bell}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Icon name="bell" size={22} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

type Tile = { icon: IconName; label: string; href: string };
const EMPLOYEE_TILES: Tile[] = [
  { icon: 'check', label: 'Tasks', href: '/tasks' },
  { icon: 'coffee', label: 'Leaves', href: '/leaves' },
  { icon: 'sparkle', label: 'Announcements', href: '/announcements' },
  { icon: 'money', label: 'Payroll', href: '/payroll' },
  { icon: 'fileText', label: 'Documents', href: '/documents' },
  { icon: 'flag', label: 'Holidays', href: '/holidays' },
  { icon: 'users', label: 'Team', href: '/team' },
  { icon: 'phone', label: 'Help', href: '/help' },
  { icon: 'user', label: 'Profile', href: '/profile' },
];
const HR_TILES: Tile[] = [
  { icon: 'check', label: 'Approvals', href: '/approvals' },
  { icon: 'briefcase', label: 'Employees', href: '/employees' },
];

export default function DashboardScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    try {
      setUnread(await unreadCount());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread]);
  useFocusEffect(
    useCallback(() => {
      refreshUnread();
    }, [refreshUnread]),
  );

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const employee = (user?.employee as any) ?? {};
  const department = employee?.department?.name || employee?.department || '—';
  const empId = employee?.empId || '—';
  const isAdminOrHr = user?.role === 'admin' || user?.role === 'hr';

  return (
    <>
      <Stack.Screen options={{ headerRight: () => <BellIcon count={unread} /> }} />
      <View style={styles.container}>
        <GlassContainer style={styles.card}>
          <Text style={styles.greeting}>Welcome,</Text>
          <Text style={styles.name}>{user?.name || user?.email || 'Employee'}</Text>
          <Text style={styles.meta}>Role: {user?.role || '—'}</Text>
          <Text style={styles.meta}>Emp ID: {empId}</Text>
          <Text style={styles.meta}>Department: {department}</Text>
        </GlassContainer>

        {isAdminOrHr ? (
          <>
            <Text style={styles.sectionLabel}>HR</Text>
            <View style={styles.tilesGrid}>
              {HR_TILES.map((t) => (
                <Pressable
                  key={t.href}
                  onPress={() => router.push(t.href as any)}
                  style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
                >
                  <Icon name={t.icon} size={28} />
                  <Text style={styles.tileLabel}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.sectionLabel}>Workspace</Text>
        <View style={styles.tilesGrid}>
          {EMPLOYEE_TILES.map((t) => (
            <Pressable
              key={t.href}
              onPress={() => router.push(t.href as any)}
              style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
            >
              <Icon name={t.icon} size={28} />
              <Text style={styles.tileLabel}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.logoutWrapper}>
          <NativeButton title="Logout" onPress={handleLogout} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.bg,
  },
  card: { padding: theme.spacing.lg },
  greeting: {
    fontSize: theme.typography.size.lg,
    color: theme.colors.textMuted,
  },
  name: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  meta: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xs,
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  tile: {
    width: '47%',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  tilePressed: {
    opacity: 0.7,
  },
  tileLabel: {
    fontSize: theme.typography.size.md,
    color: theme.colors.text,
    fontWeight: '600',
  },
  logoutWrapper: {
    marginTop: 'auto',
    height: 48,
  },
  bell: {
    marginRight: theme.spacing.md,
    paddingHorizontal: 4,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    backgroundColor: theme.colors.danger,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
}));
