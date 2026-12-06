import { Platform, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { radii, spacing, typography, useRoomieTheme } from '@/theme';

import { PrimaryButton, type ButtonProps } from './button';

export type EmptyStateProps = ViewProps & {
  title: string;
  description: string;
  action?: ButtonProps & { onPress: NonNullable<ButtonProps['onPress']> };
};

const webInsetEmpty =
  Platform.OS === 'web'
    ? ({
        boxShadow: 'inset 0 2px 6px rgba(139, 115, 85, 0.07)',
      } as object)
    : undefined;

export function EmptyState({ title, description, action, style, ...props }: EmptyStateProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  return (
    <View
      {...props}
      style={[
        styles.container,
        !isDark && webInsetEmpty,
        {
          backgroundColor: isDark ? colors.pillBg : '#F4F0E8',
          borderColor: isDark ? colors.border : '#EAE4D8',
        },
        style,
      ]}>
      <Text
        accessibilityRole="header"
        style={[typography.heading, styles.text, { color: colors.text }]}>
        {title}
      </Text>
      <Text style={[typography.supporting, styles.text, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {action && <PrimaryButton {...action} size="sm" style={styles.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    borderRadius: radii.card,
    borderWidth: 1,
    alignItems: 'center',
    gap: spacing.sm,
  },
  text: { textAlign: 'center', maxWidth: 320 },
  action: { marginTop: spacing.sm },
});
