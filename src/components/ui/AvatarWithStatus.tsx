import { memo } from 'react';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Avatar } from '../core/Avatar';
import { statusColor, type StatusKey } from '../../theme/helpers';

type AvatarWithStatusProps = {
  name: string;
  size?: number;
  status?: StatusKey;
};

export const AvatarWithStatus = memo(function AvatarWithStatus({
  name,
  size = 44,
  status,
}: AvatarWithStatusProps) {
  const { theme } = useUnistyles();
  const dotColor = status ? statusColor(status, theme).fg : theme.colors.textSoft;

  return (
    <View style={styles.wrap}>
      <Avatar name={name} size={size} />
      {status ? (
        <View
          style={[
            styles.dot,
            { backgroundColor: dotColor, borderColor: theme.colors.surface },
          ]}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create(() => ({
  wrap: {
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
}));
