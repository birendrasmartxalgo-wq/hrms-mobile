import { memo } from 'react';
import { StyleSheet as RNStyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

type DividerProps = {
  spacing?: number;
  style?: StyleProp<ViewStyle>;
};

export const Divider = memo(function Divider({ spacing = 0, style }: DividerProps) {
  return (
    <View
      style={[
        styles.line,
        spacing > 0 && { marginVertical: spacing },
        style,
      ]}
    />
  );
});

const styles = StyleSheet.create((theme) => ({
  line: {
    height: RNStyleSheet.hairlineWidth,
    backgroundColor: theme.colors.border,
  },
}));
