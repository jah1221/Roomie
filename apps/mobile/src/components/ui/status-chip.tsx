import { Platform, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type StatusChipProps = ViewProps & {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'info' | 'error';
};

const DOT_COLORS = {
  neutral: '#6E6A63',
  success: '#15803D',
  warning: '#C2410C',
  info: '#6D28D9',
  error: '#B42318',
} as const;

const webChipClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 2px 6px rgba(139, 115, 85, 0.08), inset 0 1px 2px rgba(255, 255, 255, 0.75)',
      } as object)
    : undefined;

export function StatusChip({ label, tone = 'neutral', style, ...props }: StatusChipProps) {
  const { colors } = useRoomieTheme();
  const backgrounds = {
    neutral: '#F1EDE5',
    success: '#DCFCE7',
    warning: '#FFEDD5',
    info: '#EDE9FE',
    error: colors.errorSurface,
  };
  const foreground =
    tone === 'error' ? colors.error : tone === 'neutral' ? colors.text : palette.charcoal;

  return (
    <View
      {...props}
      style={[styles.chip, webChipClay, { backgroundColor: backgrounds[tone] }, style]}>
      <View style={[styles.dot, { backgroundColor: DOT_COLORS[tone] }]} />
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
