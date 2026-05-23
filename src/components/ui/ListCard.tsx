import { Children, type ReactNode } from 'react';
import { StyleSheet as RNStyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

type ListCardProps = {
  children: ReactNode;
  shadow?: 's1' | 's2';
  dimmed?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ListCard({ children, shadow = 's2', dimmed = false, style }: ListCardProps) {
  styles.useVariants({ shadow });
  const items = Children.toArray(children).filter(Boolean);

  return (
    <View style={[styles.card, dimmed && styles.dimmed, style]}>
      {items.map((child, i) => (
        <View key={i} style={[styles.item, i < items.length - 1 && styles.divider]}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    variants: {
      shadow: {
        s1: theme.shadow.s1,
        s2: theme.shadow.s2,
      },
    },
  },
  dimmed: {
    opacity: theme.opacity.dimmed,
  },
  item: {},
  divider: {
    borderBottomWidth: RNStyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
}));
