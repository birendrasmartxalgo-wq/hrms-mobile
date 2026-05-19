import {
  View,
  Text,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { Stack, router } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { NativeButton } from '../src/components/core/NativeButton';
import { useAuthStore } from '../src/store/useAuthStore';
import { updateProfile, type UpdateProfilePayload } from '../src/services/profileApi';
import { api } from '../src/api/client';

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
}

function Field({ label, value, onChange, placeholder, multiline, keyboardType }: FieldProps) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSoft}
        multiline={multiline}
        keyboardType={keyboardType}
        style={[styles.input, multiline && styles.inputMultiline]}
      />
    </View>
  );
}

export default function ProfileEditScreen() {
  const user = useAuthStore((s) => s.user);
  const emp = (user?.employee as any) || {};
  const { theme } = useUnistyles();

  const [name, setName] = useState<string>(user?.name || '');
  const [phone, setPhone] = useState<string>(emp.phone || '');
  const [emergencyContact, setEmergencyContact] = useState<string>(emp.emergencyContact || '');
  const [address, setAddress] = useState<string>(emp.address || '');
  const [dateOfBirth, setDateOfBirth] = useState<string>(emp.dateOfBirth?.slice?.(0, 10) || '');
  const [bloodGroup, setBloodGroup] = useState<string>(emp.bloodGroup || '');
  const [personalEmail, setPersonalEmail] = useState<string>(emp.personalEmail || '');
  const [linkedIn, setLinkedIn] = useState<string>(emp.linkedIn || '');
  const [bio, setBio] = useState<string>(emp.bio || '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const payload: UpdateProfilePayload = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      emergencyContact: emergencyContact.trim() || undefined,
      address: address.trim() || undefined,
      dateOfBirth: dateOfBirth.trim() || undefined,
      bloodGroup: bloodGroup.trim() || undefined,
      personalEmail: personalEmail.trim() || undefined,
      linkedIn: linkedIn.trim() || undefined,
      bio: bio.trim() || undefined,
    };
    const { ok, body } = await updateProfile(payload);
    if (!ok) {
      setSaving(false);
      Alert.alert('Save failed', body?.message || 'Could not update profile.');
      return;
    }
    try {
      const { data } = await api.api.v1.auth.me.get();
      if (data) useAuthStore.setState({ user: (data as any).user });
    } catch {}
    setSaving(false);
    Alert.alert('Saved', 'Profile updated.', [{ text: 'OK', onPress: () => router.back() }]);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit Profile' }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
        <Field label="Full Name" value={name} onChange={setName} />
        <Field label="Phone" value={phone} onChange={setPhone} keyboardType="phone-pad" />
        <Field label="Emergency Contact" value={emergencyContact} onChange={setEmergencyContact} />
        <Field
          label="Personal Email"
          value={personalEmail}
          onChange={setPersonalEmail}
          keyboardType="email-address"
        />
        <Field label="Address" value={address} onChange={setAddress} multiline />
        <Field label="Date of Birth (YYYY-MM-DD)" value={dateOfBirth} onChange={setDateOfBirth} />
        <Field label="Blood Group" value={bloodGroup} onChange={setBloodGroup} />
        <Field label="LinkedIn URL" value={linkedIn} onChange={setLinkedIn} />
        <Field label="Bio" value={bio} onChange={setBio} multiline />

        <View style={styles.actions}>
          {saving ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <View style={styles.btnWrap}>
              <NativeButton title="Save" onPress={save} />
            </View>
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: {
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing['3xl'],
  },
  field: { gap: theme.spacing.xs },
  label: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontSize: theme.typography.size.lg,
  },
  inputMultiline: {
    height: 96,
    paddingTop: theme.spacing.sm,
    textAlignVertical: 'top',
  },
  actions: { marginTop: theme.spacing.lg },
  btnWrap: { height: 48 },
}));
