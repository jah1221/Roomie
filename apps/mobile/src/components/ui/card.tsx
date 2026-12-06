import { Platform, StyleSheet, useWindowDimensions, View, type ViewProps } from 'react-native';

import { palette, radii, spacing, useRoomieTheme } from '@/theme';

export type CardProps = ViewProps & {
  variant?: 'default' | 'highlight' | 'subtle';
};

const webClayShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 10px 26px rgba(139, 115, 85, 0.09), 0 2px 6px rgba(139, 115, 85, 0.05), inset 0 2px 3px rgba(255, 255, 255, 0.95), inset 0 -3px 6px rgba(139, 115, 85, 0.05)',
      } as object)
    : undefined;

const webHighlightClayShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 10px 26px rgba(221, 176, 47, 0.14), 0 2px 6px rgba(139, 115, 85, 0.06), inset 0 2px 4px rgba(255, 255, 255, 0.9), inset 0 -3px 6px rgba(221, 176, 47, 0.10)',
      } as object)
    : undefined;

const webSubtleClayShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          'inset 0 2px 5px rgba(139, 115, 85, 0.07), inset 0 -1px 2px rgba(255, 255, 255, 0.8)',
      } as object)
    : undefined;

export function Card({ variant = 'default', style, ...props }: CardProps) {
  const { colors, mode } = useRoomieTheme();
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const isDark = mode === 'dark';

  const surfaceStyle =
    variant === 'highlight'
      ? { backgroundColor: colors.surfaceHighlight, borderColor: isDark ? colors.clayBorder : palette.yellow }
      : variant === 'subtle'
        ? { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
        : { backgroundColor: colors.card, borderColor: colors.pillBorder };

  const webShadow =
    isDark
      ? Platform.OS === 'web'
        ? ({
            boxShadow:
              '0 10px 26px rgba(0, 0, 0, 0.34), inset 0 1px 1px rgba(255, 255, 255, 0.06)',
          } as object)
        : undefined
      : variant === 'highlight'
        ? webHighlightClayShadow
        : variant === 'subtle'
          ? webSubtleClayShadow
          : webClayShadow;

  return (
    <View
      {...props}
      style={[
        styles.card,
        compact && styles.cardCompact,
        variant !== 'subtle' && styles.elevated,
        surfaceStyle,
        webShadow,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.xl,
    borderWidth: 1,
    borderRadius: radii.card,
    gap: spacing.md,
  },
  cardCompact: {
    padding: spacing.lg,
    gap: spacing.sm + 2,
  },
  elevated: {
    shadowColor: '#8B7355',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
});
