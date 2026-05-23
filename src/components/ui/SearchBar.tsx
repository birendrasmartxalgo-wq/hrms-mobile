import { TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../core/Icon';

type SearchBarProps = {
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  style?: StyleProp<ViewStyle>;
};

export function SearchBar({
  placeholder = 'Search…',
  value,
  onChangeText,
  style,
}: SearchBarProps) {
  const { theme } = useUnistyles();

  return (
    <View style={[styles.container, style]}>
      <Icon name="search" size={18} style={styles.icon} />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSoft}
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    position: 'relative',
  },
  icon: {
    position: 'absolute',
    left: 14,
    top: 13,
    zIndex: theme.zIndex.raised,
  },
  input: {
    height: 44,
    paddingHorizontal: theme.spacing.lg,
    paddingLeft: 40,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
  },
}));
