import {
  View,
  Text,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useState } from 'react';
import { Stack, router } from 'expo-router';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { NativeButton } from '../src/components/core/NativeButton';
import { changePassword } from '../src/services/profileApi';

export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { theme } = useUnistyles();

  const submit = async () => {
    if (!current || !next || !confirm) {
      Alert.alert('Missing fields', 'All fields are required.');
      return;
    }
    if (next.length < 8) {
      Alert.alert('Too short', 'New password must be at least 8 characters.');
      return;
    }
    if (next !== confirm) {
      Alert.alert('Mismatch', 'New password and confirmation do not match.');
      return;
    }
    setSubmitting(true);
    const { ok, body } = await changePassword(current, next);
    setSubmitting(false);
    if (!ok) {
      Alert.alert('Failed', body?.message || 'Could not change password.');
      return;
    }
    Alert.alert('Done', 'Password changed.', [{ text: 'OK', onPress: () => router.back() }]);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Change Password' }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
        <Text style={styles.label}>Current Password</Text>
        <TextInput
          value={current}
          onChangeText={setCurrent}
          secureTextEntry
          style={styles.input}
          placeholderTextColor={theme.colors.textSoft}
        />
        <Text style={styles.label}>New Password</Text>
        <TextInput
          value={next}
          onChangeText={setNext}
          secureTextEntry
          style={styles.input}
          placeholderTextColor={theme.colors.textSoft}
        />
        <Text style={styles.label}>Confirm New Password</Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          style={styles.input}
          placeholderTextColor={theme.colors.textSoft}
        />

        <View style={styles.actions}>
          {submitting ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <View style={styles.btnWrap}>
              <NativeButton title="Update Password" onPress={submit} />
            </View>
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  scroll: { padding: theme.spacing.lg, gap: theme.spacing.sm },
  label: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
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
  actions: { marginTop: theme.spacing.xl },
  btnWrap: { height: 48 },
}));
