import { useState, type PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, RoomieMark, SecondaryButton, StatusChip, TextButton } from '@/components/ui';
import { spacing, typography, useRoomieTheme } from '@/theme';

export function AuthHeader({ title, subtitle, onBack, backLabel = 'Back' }: {
  title: string; subtitle: string; onBack?: () => void; backLabel?: string;
}) {
  const { colors } = useRoomieTheme();
  return <View style={authStyles.header}>
    {onBack && <SecondaryButton label={backLabel} onPress={onBack} style={authStyles.back} />}
    <View style={authStyles.heading}>
      <RoomieMark size={104} />
      <Text accessibilityRole="header" style={[typography.title, authStyles.center, { color: colors.text }]}>{title}</Text>
      <Text style={[typography.body, authStyles.center, { color: colors.textSecondary }]}>{subtitle}</Text>
    </View>
  </View>;
}

export function DemoTools({ children }: PropsWithChildren) {
  const [expanded, setExpanded] = useState(false);
  return <View style={authStyles.group}>
    <TextButton label={expanded ? 'Hide preview states' : 'Preview states'}
      accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} />
    {expanded && <View style={authStyles.group}>{children}</View>}
  </View>;
}

export function DemoNotice() {
  const { colors } = useRoomieTheme();
  return <View style={authStyles.notice}>
    <StatusChip label="Demo only" tone="info" />
    <Text style={[typography.supporting, authStyles.center, { color: colors.textSecondary }]}>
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
  form: { gap: spacing.xl },
  header: { gap: spacing.xl },
  heading: { alignItems: 'center', gap: spacing.md },
  center: { textAlign: 'center', maxWidth: '100%' },
  back: { alignSelf: 'flex-start' },
  notice: { alignItems: 'center', gap: spacing.sm },
});
