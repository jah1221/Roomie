import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radii, spacing, useRoomieTheme } from '@/theme';

interface SkeletonBoxProps {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBox({
  width = '100%',
  height,
  radius = radii.control,
  style,
}: SkeletonBoxProps) {
  const { mode } = useRoomieTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: mode === 'dark' ? '#36322D' : '#EAE4D8',
          opacity,
        },
        style,
      ]}
    />
  );
}

interface DashboardSkeletonProps {
  cards?: number;
  compactHeader?: boolean;
}

export function DashboardSkeleton({
  cards = 3,
  compactHeader = false,
}: DashboardSkeletonProps) {
  const { colors, mode } = useRoomieTheme();
  const cardBg = mode === 'dark' ? colors.card : '#FFFFFF';
  const cardBorder = mode === 'dark' ? colors.border : '#EFEAE0';

  return (
    <View style={styles.container}>
      {/* Profile header skeleton */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <SkeletonBox width={46} height={46} radius={23} />
          <View style={styles.headerText}>
            <SkeletonBox width={132} height={18} radius={8} />
            <SkeletonBox width={170} height={12} radius={6} />
          </View>
        </View>
        <SkeletonBox width={42} height={42} radius={21} />
      </View>

      {/* Summary / calendar card skeleton */}
      {!compactHeader && (
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}>
          <SkeletonBox width="56%" height={20} radius={8} />
          <SkeletonBox width="40%" height={13} radius={6} />
          <View style={styles.stripRow}>
            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
              <SkeletonBox
                key={day}
                width={38}
                height={56}
                radius={19}
              />
            ))}
          </View>
        </View>
      )}

      {/* Filter pills skeleton */}
      <View style={styles.pillRow}>
        <SkeletonBox width={96} height={36} radius={18} />
        <SkeletonBox width={104} height={36} radius={18} />
        <SkeletonBox width={88} height={36} radius={18} />
      </View>

      {/* Content cards skeleton */}
      {Array.from({ length: cards }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: cardBorder },
          ]}>
          <View style={styles.cardTopRow}>
            <SkeletonBox width={44} height={44} radius={14} />
            <View style={styles.cardTextCol}>
              <SkeletonBox width="68%" height={16} radius={7} />
              <SkeletonBox width="44%" height={12} radius={6} />
            </View>
          </View>
          <View style={styles.cardActionRow}>
            <SkeletonBox width="48%" height={38} radius={19} />
            <SkeletonBox width="48%" height={38} radius={19} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  headerText: {
    gap: 8,
    flex: 1,
  },
  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  stripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: spacing.xs,
  },
  pillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cardTextCol: {
    flex: 1,
    gap: 8,
  },
  cardActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
