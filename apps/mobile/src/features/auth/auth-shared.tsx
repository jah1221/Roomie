import { StyleSheet, Text, View } from 'react-native';

import { Card, StatusChip } from '@/components/ui';
import { spacing, typography, useRoomieTheme } from '@/theme';

export function DemoNotice() {
  const { colors } = useRoomieTheme();
  return <View style={authStyles.group}>
    <StatusChip label="Demo only" tone="info" />
    <Text style={[typography.supporting, { color: colors.textSecondary }]}>
      No email is sent. This preview does not create an account or sign you in.
    </Text>
  </View>;
}

export function DemoRequestError({ message }: { message: string }) {
  const { colors } = useRoomieTheme();
  if (!message) return null;
  return <Card style={{ backgroundColor: colors.errorSurface, borderColor: colors.error }}>
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[typography.body, { color: colors.error }]}>{message}</Text>
  </Card>;
}

export const authStyles = StyleSheet.create({
  screen: { maxWidth: 440, gap: spacing.xxl },
  group: { gap: spacing.sm },
});
