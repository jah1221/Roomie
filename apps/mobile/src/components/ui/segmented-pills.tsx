import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export interface SegmentedPillOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedPillsProps<T extends string> {
  options: readonly SegmentedPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const webTrackClay =
  Platform.OS === 'web'
    ? ({
        boxShadow: 'inset 0 2px 5px rgba(139, 115, 85, 0.09)',
      } as object)
    : undefined;

const webActivePillClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 4px 10px rgba(221, 176, 47, 0.28), inset 0 2px 2px rgba(255, 255, 255, 0.5)',
      } as object)
    : undefined;

export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
}: SegmentedPillsProps<T>) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';

  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        styles.group,
        !isDark && webTrackClay,
        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
      ]}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              styles.pill,
              selected && { backgroundColor: colors.primary },
              selected && !isDark && webActivePillClay,
              !selected && pressed && { backgroundColor: colors.secondaryPressed },
            ]}>
            <Text
              numberOfLines={1}
              style={[
                typography.supporting,
                styles.label,
                {
                  color: selected ? colors.onPrimary : colors.textSecondary,
                  fontWeight: selected ? '700' : '600',
                },
              ]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    gap: spacing.xs,
  },
  pill: {
    flexGrow: 1,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
  },
});
