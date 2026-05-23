import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

type SectionHeaderProps = {
  children: ReactNode;
  paddingHorizontal?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function SectionHeader({ children, paddingHorizontal = true, style }: SectionHeaderProps) {
  return (
    <View style={[styles.container, paddingHorizontal && styles.padded, style]}>
      <Text style={styles.label}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xs,
  },
  padded: {
    paddingHorizontal: theme.spacing.lg,
  },
  label: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.bold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: theme.colors.textMuted,
  },
}));
