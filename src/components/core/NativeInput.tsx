import React from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

/**
 * Cross-platform text input. Uses native TextInput rather than @expo/ui
 * input — TextInput's controlled-value reliability matters more than
 * the small native-feel win on text fields.
 */
export function NativeInput(props: TextInputProps) {
  const { theme } = useUnistyles();
  return (
    <TextInput
      style={[styles.input, props.style]}
      placeholderTextColor={theme.colors.textSoft}
      {...props}
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface2,
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
  },
}));
