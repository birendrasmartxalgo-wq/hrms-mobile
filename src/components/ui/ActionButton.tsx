import { memo } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon, type IconName } from '../core/Icon';
import type { AppTheme } from '../../theme/tokens';

type ActionButtonTint = 'primary' | 'success' | 'danger' | 'muted';
type ActionButtonSize = 'sm' | 'md';

type ActionButtonProps = {
  icon: IconName;
  onPress: () => void;
  size?: ActionButtonSize;
  tint?: ActionButtonTint;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const SIZE_MAP: Record<ActionButtonSize, number> = { sm: 32, md: 36 };

const tintColors = (t: ActionButtonTint, theme: AppTheme) => {
  const map = {
    primary: { bg: theme.colors.primary50, fg: theme.colors.primary },
    success: { bg: theme.colors.success50, fg: theme.colors.success },
    danger: { bg: theme.colors.danger50, fg: theme.colors.danger },
    muted: { bg: theme.colors.bgAlt, fg: theme.colors.textMuted },
  };
  return map[t];
};

export const ActionButton = memo(function ActionButton({
  icon,
  onPress,
  size = 'md',
  tint = 'primary',
  disabled = false,
  style,
}: ActionButtonProps) {
  const { theme } = useUnistyles();
  const colors = tintColors(tint, theme);
  const dim = SIZE_MAP[size];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: colors.bg,
        },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <Icon name={icon} size={size === 'sm' ? 14 : 16} color={colors.fg} />
    </Pressable>
  );
});

const styles = StyleSheet.create((theme) => ({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: theme.opacity.disabled,
  },
  pressed: {
    opacity: theme.opacity.dimmed,
  },
}));
