import { Pressable, StyleSheet, Text, View } from 'react-native';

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

export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
}: SegmentedPillsProps<T>) {
  const { colors } = useRoomieTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.group, { backgroundColor: colors.disabled, borderColor: colors.border }]}>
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
    padding: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    gap: spacing.xs,
  },
  pill: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
