import { StyleSheet, View, type ViewProps } from 'react-native';

import { radii, spacing, useRoomieTheme } from '@/theme';

export function Card({ style, ...props }: ViewProps) {
  const { colors } = useRoomieTheme();
  return <View {...props} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]} />;
}

const styles = StyleSheet.create({
  card: { padding: spacing.xxl, borderWidth: 1, borderRadius: radii.card, gap: spacing.md },
});
