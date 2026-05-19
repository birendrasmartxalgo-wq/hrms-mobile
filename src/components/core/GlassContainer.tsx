import React from 'react';
import { Platform, StyleSheet as RNStyleSheet, View, type ViewStyle } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

type Intensity = 'clear' | 'regular' | 'none';

interface GlassContainerProps {
  children: React.ReactNode;
  style?: import('react-native').StyleProp<ViewStyle>;
  intensity?: Intensity;
  padded?: boolean;
}

const glassSupported = Platform.OS === 'ios' && isGlassEffectAPIAvailable();

export function GlassContainer({
  children,
  style,
  intensity = 'regular',
  padded = true,
}: GlassContainerProps) {
  const { theme } = useUnistyles();
  return (
    <View style={[styles.container, !glassSupported && styles.fallback, style]}>
      {glassSupported && (
        <GlassView
          style={RNStyleSheet.absoluteFillObject}
          glassEffectStyle={intensity}
          colorScheme={theme.name === 'dark' ? 'dark' : 'light'}
        />
      )}
      <View style={padded ? styles.content : undefined}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    overflow: 'hidden',
    borderRadius: theme.radii.xl,
    backgroundColor: 'transparent',
  },
  fallback: {
    backgroundColor: theme.colors.surface,
    borderWidth: RNStyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
  },
  content: {
    padding: theme.spacing.lg,
  },
}));
