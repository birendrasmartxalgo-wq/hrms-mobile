import { memo } from 'react';
import { StyleSheet as RNStyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

type DataRowProps = {
  label: string;
  value: string | number | null | undefined;
  divider?: boolean;
  style?: StyleProp<ViewStyle>;
};

export const DataRow = memo(function DataRow({ label, value, divider = false, style }: DataRowProps) {
  return (
    <View style={[styles.row, divider && styles.divider, style]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value ?? '—'}</Text>
    </View>
  );
});

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  divider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  label: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    flex: 1,
  },
  value: {
    fontSize: theme.typography.size.md,
    fontWeight: theme.typography.weight.medium,
    color: theme.colors.text,
    textAlign: 'right',
    flex: 1,
  },
}));
