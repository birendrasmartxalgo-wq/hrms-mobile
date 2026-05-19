import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export function UpgradeRequired() {
  const handleUpgrade = () => {
    Linking.openURL('market://details?id=com.smartxalgo.hrms').catch(() => {
      Linking.openURL(
        'https://play.google.com/store/apps/details?id=com.smartxalgo.hrms',
      );
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Update Required</Text>
      <Text style={styles.subtitle}>
        A new version of the SmartX HRMS app is available. Please update to continue using the app.
      </Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={handleUpgrade}
      >
        <Text style={styles.buttonText}>Update Now</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.bg,
  },
  title: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: theme.spacing.lg,
  },
  subtitle: {
    fontSize: theme.typography.size.lg,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  button: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderRadius: theme.radii.md,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.size.lg,
    fontWeight: '700',
  },
}));
