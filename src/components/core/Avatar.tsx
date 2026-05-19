/**
 * Avatar — initial bubble with deterministic color from name hash.
 * Ported from design_screen/components.jsx:70-84.
 */
import { memo } from 'react';
import { Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

const AVATAR_COLORS = [
  '#5B5BF5',
  '#14B8A6',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#0EA5E9',
  '#16A34A',
  '#EC4899',
  '#F97316',
  '#6366F1',
] as const;

type AvatarProps = {
  name?: string;
  size?: number;
  color?: string;
};

function initialsFrom(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function colorFor(name: string): string {
  const code = name.charCodeAt(0) || 0;
  return AVATAR_COLORS[code % AVATAR_COLORS.length];
}

function AvatarBase({ name = '?', size = 36, color }: AvatarProps) {
  const bg = color ?? colorFor(name);
  return (
    <View
      style={[
        styles.bubble,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.4 }]}>{initialsFrom(name)}</Text>
    </View>
  );
}

export const Avatar = memo(AvatarBase);

const styles = StyleSheet.create(() => ({
  bubble: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  text: {
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: 0.2,
  },
}));
