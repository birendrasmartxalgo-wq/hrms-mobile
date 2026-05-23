import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon, type IconName } from '../core/Icon';
import type { AppTheme } from '../../theme/tokens';

type BannerVariant = 'info' | 'success' | 'warn' | 'danger';

type BannerProps = {
  variant?: BannerVariant;
  icon?: IconName;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const variantColors = (v: BannerVariant, theme: AppTheme) => {
  const map = {
    info: { bg: theme.colors.info50, border: theme.colors.info100, fg: theme.colors.infoText },
    success: { bg: theme.colors.success50, border: theme.colors.success100, fg: theme.colors.success },
    warn: { bg: theme.colors.warn50, border: theme.colors.warn100, fg: theme.colors.warnText },
    danger: { bg: theme.colors.danger50, border: theme.colors.danger100, fg: theme.colors.danger },
  };
  return map[v];
};

export function Banner({ variant = 'info', icon, children, style }: BannerProps) {
  const { theme } = useUnistyles();
  const colors = variantColors(variant, theme);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.bg, borderColor: colors.border },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={colors.fg} /> : null}
      <View style={styles.content}>
        {typeof children === 'string' ? (
          <Text style={[styles.text, { color: colors.fg }]}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
  },
  content: {
    flex: 1,
  },
  text: {
    fontSize: theme.typography.size.md,
  },
}));
