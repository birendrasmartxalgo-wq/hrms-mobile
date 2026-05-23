import { memo } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import type { AppTheme } from '../../theme/tokens';

export type BadgeVariant = 'success' | 'danger' | 'warn' | 'info' | 'primary' | 'muted';

type StatusBadgeProps = {
  label: string;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  uppercase?: boolean;
  style?: StyleProp<ViewStyle>;
};

const variantColors = (variant: BadgeVariant, theme: AppTheme) => {
  const map: Record<BadgeVariant, { bg: string; fg: string }> = {
    success: { bg: theme.colors.success100, fg: theme.colors.success },
    danger: { bg: theme.colors.danger100, fg: theme.colors.danger },
    warn: { bg: theme.colors.warn100, fg: theme.colors.warnText },
    info: { bg: theme.colors.info100, fg: theme.colors.infoText },
    primary: { bg: theme.colors.primary100, fg: theme.colors.primary700 },
    muted: { bg: theme.colors.bgAlt, fg: theme.colors.textMuted },
  };
  return map[variant];
};

export const StatusBadge = memo(function StatusBadge({
  label,
  variant = 'muted',
  size = 'sm',
  uppercase = true,
  style,
}: StatusBadgeProps) {
  const { theme } = useUnistyles();
  const colors = variantColors(variant, theme);

  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }, style]}>
      <Text
        style={[
          styles.text,
          { color: colors.fg },
          size === 'md' && styles.textMd,
          uppercase && styles.uppercase,
        ]}
      >
        {label}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create((theme) => ({
  pill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radii.pill,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.bold,
  },
  textMd: {
    fontSize: theme.typography.size.sm,
  },
  uppercase: {
    textTransform: 'uppercase',
  },
}));
