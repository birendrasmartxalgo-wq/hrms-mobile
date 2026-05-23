import { memo } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

type HeadingBlockProps = {
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
};

export const HeadingBlock = memo(function HeadingBlock({
  title,
  subtitle,
  align = 'left',
  size = 'md',
  style,
}: HeadingBlockProps) {
  return (
    <View style={[styles.container, style]}>
      <Text
        style={[
          styles.title,
          { textAlign: align },
          size === 'sm' && styles.titleSm,
          size === 'lg' && styles.titleLg,
        ]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { textAlign: align }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create((theme) => ({
  container: {
    gap: 2,
  },
  title: {
    fontSize: 19,
    fontWeight: theme.typography.weight.bold,
    letterSpacing: theme.typography.letterSpacing.tight,
    color: theme.colors.text,
  },
  titleSm: {
    fontSize: theme.typography.size.lg,
  },
  titleLg: {
    fontSize: theme.typography.size['2xl'],
  },
  subtitle: {
    fontSize: theme.typography.size.base,
    color: theme.colors.textMuted,
  },
}));
