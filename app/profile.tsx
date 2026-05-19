import {
  View,
  Text,
  StyleSheet as RNStyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { NativeButton } from '../src/components/core/NativeButton';
import { GlassContainer } from '../src/components/core/GlassContainer';
import { Icon } from '../src/components/core/Icon';
import { useAuthStore } from '../src/store/useAuthStore';
import { uploadAvatar } from '../src/services/profileApi';
import { api } from '../src/api/client';

interface RowProps {
  label: string;
  value?: string | number | null;
}
function Row({ label, value }: RowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value ?? '—'}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const { theme } = useUnistyles();

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const emp = (user?.employee as any) || {};
  const dept = emp.department?.name || emp.department || '—';
  const avatarUrl = emp.avatar || emp.avatarUrl;

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Photo library permission is required to change your avatar.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setUploadingAvatar(true);
    const { ok, body } = await uploadAvatar(result.assets[0].uri);
    if (!ok) {
      setUploadingAvatar(false);
      Alert.alert('Upload failed', body?.message || 'Could not upload avatar.');
      return;
    }
    try {
      const { data } = await api.api.v1.auth.me.get();
      if (data) useAuthStore.setState({ user: (data as any).user });
    } catch {}
    setUploadingAvatar(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} style={styles.scrollWrap}>
      <GlassContainer style={styles.card}>
        <Pressable onPress={pickAvatar} style={styles.avatarWrap}>
          {uploadingAvatar ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarInitial}>
                {(user?.name || user?.email || '?').slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={styles.avatarHint}>Tap to change</Text>
        </Pressable>
        <Text style={styles.name}>{user?.name || '—'}</Text>
        <Text style={styles.subtitle}>{user?.email}</Text>
        <Text style={styles.subtitle}>Role: {user?.role}</Text>
      </GlassContainer>

      <GlassContainer style={styles.card}>
        <Text style={styles.sectionTitle}>Employment</Text>
        <Row label="Employee ID" value={emp.empId} />
        <Row label="Designation" value={emp.designation} />
        <Row label="Department" value={dept} />
        <Row label="Date of Joining" value={emp.dateOfJoining?.slice?.(0, 10)} />
        <Row label="Status" value={emp.status} />
      </GlassContainer>

      <GlassContainer style={styles.card}>
        <Text style={styles.sectionTitle}>Contact</Text>
        <Row label="Phone" value={emp.phone} />
        <Row label="Personal Email" value={emp.personalEmail} />
        <Row label="Address" value={emp.address} />
      </GlassContainer>

      <View style={styles.linkList}>
        <ProfileLink label="Edit Profile" onPress={() => router.push('/profile-edit')} />
        <ProfileLink label="Salary Slips" onPress={() => router.push('/payroll')} />
        <ProfileLink label="Change Password" onPress={() => router.push('/change-password')} />
      </View>

      <View style={styles.logoutWrapper}>
        <NativeButton title="Logout" onPress={handleLogout} />
      </View>
    </ScrollView>
  );
}

function ProfileLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
    >
      <Text style={styles.linkLabel}>{label}</Text>
      <Icon name="chevronR" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  scrollWrap: { backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },
  card: { padding: theme.spacing.lg },
  avatarWrap: { alignItems: 'center', marginBottom: theme.spacing.md },
  avatar: { width: 88, height: 88, borderRadius: 44 },
  avatarPlaceholder: {
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: theme.colors.onPrimary,
    fontSize: 36,
    fontWeight: '700',
  },
  avatarHint: {
    marginTop: theme.spacing.xs,
    fontSize: theme.typography.size.sm,
    color: theme.colors.primary,
  },
  name: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.primary,
    marginBottom: theme.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  rowLabel: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  rowValue: {
    fontSize: theme.typography.size.md,
    color: theme.colors.text,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: theme.spacing.md,
  },
  linkList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  linkRowPressed: {
    backgroundColor: theme.colors.bgAlt,
  },
  linkLabel: {
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
  },
  logoutWrapper: { height: 48, marginTop: theme.spacing.md },
}));
