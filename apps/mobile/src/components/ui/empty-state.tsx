import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { spacing, typography, useRoomieTheme } from '@/theme';

import { PrimaryButton, type ButtonProps } from './button';

export type EmptyStateProps = ViewProps & {
  title: string;
  description: string;
  action?: ButtonProps & { onPress: NonNullable<ButtonProps['onPress']> };
};

export function EmptyState({ title, description, action, style, ...props }: EmptyStateProps) {
  const { colors } = useRoomieTheme();
  return (
    <View {...props} style={[styles.container, style]}>
      <Text accessibilityRole="header" style={[typography.heading, styles.text, { color: colors.text }]}>{title}</Text>
      <Text style={[typography.body, styles.text, { color: colors.textSecondary }]}>{description}</Text>
      {action && <PrimaryButton {...action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: spacing.xxxl, gap: spacing.lg },
  text: { textAlign: 'center' },
});
