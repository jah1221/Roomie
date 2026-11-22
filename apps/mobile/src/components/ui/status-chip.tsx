import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export type StatusChipProps = ViewProps & {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'info' | 'error';
};

export function StatusChip({ label, tone = 'neutral', style, ...props }: StatusChipProps) {
  const { colors } = useRoomieTheme();
  const backgrounds = { neutral: colors.disabled, success: palette.mint, warning: palette.peach, info: palette.lavender, error: colors.errorSurface };
  const foreground = tone === 'error' ? colors.error : tone === 'neutral' ? colors.text : palette.charcoal;
  return (
    <View {...props} style={[styles.chip, { backgroundColor: backgrounds[tone] }, style]}>
      <Text style={[typography.caption, { color: foreground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill },
});
