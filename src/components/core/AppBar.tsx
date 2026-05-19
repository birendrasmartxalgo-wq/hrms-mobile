/**
 * AppBar — Title left, action icons right; optional back button.
 * Ported from design_screen/components.jsx:90-119.
 */
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Icon } from './Icon';

type AppBarProps = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onBack?: () => void;
  dense?: boolean;
  transparent?: boolean;
};

export function AppBar({
  title,
  subtitle,
  leading,
  trailing,
  onBack,
  dense = false,
  transparent = false,
}: AppBarProps) {
  styles.useVariants({ dense, transparent });
  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
        >
          <Icon name="chevronL" size={20} />
        </Pressable>
      ) : null}
      {leading}
      <View style={styles.titleWrap}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 2,
    variants: {
      dense: {
        true: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
        false: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
      },
      transparent: {
        true: { backgroundColor: 'transparent' },
        false: { backgroundColor: theme.colors.bg },
      },
    },
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.s1,
  },
  backPressed: {
    opacity: 0.7,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: theme.colors.text,
    variants: {
      dense: {
        true: { fontSize: 17 },
        false: {},
      },
    },
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
}));
