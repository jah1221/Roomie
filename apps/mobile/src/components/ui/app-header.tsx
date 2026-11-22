import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { spacing, typography, useRoomieTheme } from '@/theme';

import { SecondaryButton } from './button';

export type AppHeaderProps = ViewProps & {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
};

export function AppHeader({ title, subtitle, onBack, backLabel = 'Back', style, ...props }: AppHeaderProps) {
  const { colors } = useRoomieTheme();
  return (
    <View {...props} style={[styles.header, style]}>
      {onBack && <SecondaryButton label={backLabel} onPress={onBack} style={styles.back} />}
      <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>{title}</Text>
      {Boolean(subtitle) && <Text style={[typography.body, { color: colors.textSecondary }]}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  back: { alignSelf: 'flex-start', marginBottom: spacing.sm },
});
