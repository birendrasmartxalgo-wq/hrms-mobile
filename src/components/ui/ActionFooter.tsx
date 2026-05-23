import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { NativeButton } from '../core/NativeButton';

type ActionFooterProps = {
  cancelLabel?: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmDisabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionFooter({
  cancelLabel = 'Cancel',
  confirmLabel,
  onCancel,
  onConfirm,
  confirmDisabled = false,
  loading = false,
  style,
}: ActionFooterProps) {
  const isDisabled = confirmDisabled || loading;

  return (
    <View style={[styles.container, style]}>
      <Pressable
        onPress={onCancel}
        disabled={loading}
        style={({ pressed }) => [styles.cancelBtn, pressed && styles.cancelPressed]}
      >
        <Text style={styles.cancelText}>{cancelLabel}</Text>
      </Pressable>
      <View style={styles.confirmWrap}>
        <NativeButton
          title={loading ? 'Submitting…' : confirmLabel}
          onPress={onConfirm}
          disabled={isDisabled}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: theme.colors.bgAlt,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
  },
  cancelPressed: {
    opacity: theme.opacity.dimmed,
  },
  cancelText: {
    fontWeight: theme.typography.weight.semibold,
    color: theme.colors.textMuted,
  },
  confirmWrap: {
    flex: 2,
    height: 48,
  },
}));
