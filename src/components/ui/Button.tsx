import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon, type IconName } from '../core/Icon';
import type { AppTheme } from '../../theme/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  iconPosition?: 'left' | 'right';
};

const HEIGHT: Record<ButtonSize, number> = { sm: 36, md: 44, lg: 52 };

const variantStyle = (v: ButtonVariant, theme: AppTheme) => {
  const map = {
    primary: { bg: theme.colors.primary, fg: theme.colors.onPrimary, border: 'transparent' },
    secondary: { bg: 'transparent', fg: theme.colors.primary, border: theme.colors.primary },
    ghost: { bg: theme.colors.bgAlt, fg: theme.colors.textMuted, border: 'transparent' },
    danger: { bg: theme.colors.danger, fg: theme.colors.onPrimary, border: 'transparent' },
  };
  return map[v];
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
}: ButtonProps) {
  const { theme } = useUnistyles();
  const colors = variantStyle(variant, theme);
  const h = HEIGHT[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        {
          height: h,
          backgroundColor: colors.bg,
          borderColor: colors.border,
          borderWidth: variant === 'secondary' ? 1.5 : 0,
        },
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.fg} />
      ) : (
        <View style={styles.content}>
          {icon && iconPosition === 'left' ? (
            <Icon name={icon} size={size === 'sm' ? 16 : 18} color={colors.fg} />
          ) : null}
          <Text
            style={[
              styles.label,
              { color: colors.fg },
              size === 'sm' && styles.labelSm,
              size === 'lg' && styles.labelLg,
            ]}
          >
            {title}
          </Text>
          {icon && iconPosition === 'right' ? (
            <Icon name={icon} size={size === 'sm' ? 16 : 18} color={colors.fg} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  base: {
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  disabled: {
    opacity: theme.opacity.disabled,
  },
  pressed: {
    opacity: theme.opacity.pressed,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  label: {
    fontSize: theme.typography.size.lg,
    fontWeight: theme.typography.weight.semibold,
  },
  labelSm: {
    fontSize: theme.typography.size.md,
  },
  labelLg: {
    fontSize: theme.typography.size.xl,
  },
}));
