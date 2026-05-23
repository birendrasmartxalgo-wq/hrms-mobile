import React from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { Host as SwiftHost, Button as SwiftButton } from '@expo/ui/swift-ui';
import {
  Host as ComposeHost,
  Button as ComposeButton,
  Text as ComposeText,
} from '@expo/ui/jetpack-compose';
import { StyleSheet } from 'react-native-unistyles';

interface NativeButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}

export function NativeButton({ title, onPress, disabled }: NativeButtonProps) {
  if (Platform.OS === 'ios') {
    return (
      <SwiftHost matchContents>
        <SwiftButton onPress={onPress} label={title} />
      </SwiftHost>
    );
  }

  if (Platform.OS === 'android') {
    return (
      <ComposeHost matchContents>
        <ComposeButton onClick={onPress} enabled={!disabled}>
          <ComposeText>{title}</ComposeText>
        </ComposeButton>
      </ComposeHost>
    );
  }

  // Web fallback so Expo web (and previews) still render a tappable button.
  styles.useVariants({ disabled: !!disabled });
  return (
    <Pressable
      style={({ pressed }) => [styles.webButton, pressed && styles.webPressed]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.webText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  webButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    variants: {
      disabled: {
        true: { opacity: 0.5 },
        false: {},
      },
    },
  },
  webPressed: {
    opacity: 0.85,
  },
  webText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
  },
}));
