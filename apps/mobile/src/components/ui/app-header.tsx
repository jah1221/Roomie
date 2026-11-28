import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export type AppHeaderProps = ViewProps & {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  rightAction?: ReactNode;
};

export function AppHeader({
  title,
  subtitle,
  onBack,
  backLabel = 'Back',
  rightAction,
  style,
  ...props
}: AppHeaderProps) {
  const { colors } = useRoomieTheme();
  return (
    <View {...props} style={[styles.header, style]}>
      {onBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={({ pressed }) => [
            styles.backPill,
            {
              backgroundColor: pressed ? colors.secondaryPressed : '#FDF4DC',
              borderColor: '#F5E4B6',
            },
          ]}>
          <Text style={[typography.supporting, styles.backText, { color: '#7D560F' }]}>
            ← {backLabel}
          </Text>
        </Pressable>
      )}
      <View style={styles.titleRow}>
        <Text
          accessibilityRole="header"
          style={[typography.title, styles.titleText, { color: colors.text }]}>
          {title}
        </Text>
        {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
      </View>
      {Boolean(subtitle) && (
        <Text style={[typography.supporting, styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs + 2, paddingBottom: spacing.xs },
  backPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    marginBottom: spacing.xs,
  },
  backText: { fontWeight: '600' },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleText: { flex: 1, letterSpacing: -0.4 },
  rightAction: { flexShrink: 0 },
  subtitle: { lineHeight: 20 },
});
