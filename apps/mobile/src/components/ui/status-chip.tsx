import { Platform, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type StatusChipProps = ViewProps & {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'info' | 'error';
};

const LIGHT_DOT_COLORS = {
  neutral: '#6E6A63',
  success: '#15803D',
  warning: '#C2410C',
  info: '#6D28D9',
  error: '#B42318',
} as const;

const DARK_DOT_COLORS = {
  neutral: '#B3ABA0',
  success: '#4ADE80',
  warning: '#FBBF24',
  info: '#C4B5FD',
  error: '#FCA5A5',
} as const;

const webChipClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 2px 6px rgba(139, 115, 85, 0.08), inset 0 1px 2px rgba(255, 255, 255, 0.75)',
      } as object)
    : undefined;

export function StatusChip({ label, tone = 'neutral', style, ...props }: StatusChipProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';

  const backgrounds = isDark
    ? {
        neutral: colors.pillBg,
        success: '#1D3326',
        warning: colors.warningBg,
        info: '#2B243D',
        error: colors.dangerBg,
      }
    : {
        neutral: '#F1EDE5',
        success: '#DCFCE7',
        warning: '#FFEDD5',
        info: '#EDE9FE',
        error: colors.errorSurface,
      };

  const foreground = isDark
    ? {
        neutral: colors.text,
        success: '#86EFAC',
        warning: colors.warningText,
        info: '#DDD6FE',
        error: colors.dangerText,
      }[tone]
    : tone === 'error'
      ? colors.error
      : tone === 'neutral'
        ? colors.text
        : palette.charcoal;

  const dotColor = isDark ? DARK_DOT_COLORS[tone] : LIGHT_DOT_COLORS[tone];

  return (
    <View
      {...props}
      style={[
        styles.chip,
        !isDark && webChipClay,
        { backgroundColor: backgrounds[tone] },
        isDark && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={[typography.caption, { color: foreground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
