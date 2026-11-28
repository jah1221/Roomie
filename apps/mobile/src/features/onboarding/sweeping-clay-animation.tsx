import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { palette } from '@/theme';

const CLAY_BROOM = require('../../../assets/images/roomie-clay-broom.png');
const CLAY_DUSTPAN = require('../../../assets/images/roomie-clay-dustpan.png');

export function SweepingClayAnimation({
  size = 240,
  reduceMotion = false,
}: {
  size?: number;
  reduceMotion?: boolean;
}) {
  const sweep = useRef(new Animated.Value(0)).current;
  const puff = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      sweep.setValue(0.35);
      puff.setValue(0);
      return;
    }

    const useNative = Platform.OS !== 'web';

    const sweepLoop = Animated.loop(
      Animated.sequence([
        // Forward sweep into dustpan
        Animated.timing(sweep, {
          toValue: 1,
          duration: 580,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: useNative,
        }),
        // Quick playful double-tap flick
        Animated.timing(sweep, {
          toValue: 0.72,
          duration: 240,
          easing: Easing.out(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.timing(sweep, {
          toValue: 1,
          duration: 260,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: useNative,
        }),
        // Return backswing
        Animated.timing(sweep, {
          toValue: 0,
          duration: 620,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.delay(180),
      ]),
    );

    const puffLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(340),
        Animated.timing(puff, {
          toValue: 1,
          duration: 680,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(puff, {
          toValue: 0,
          duration: 120,
          useNativeDriver: useNative,
        }),
        Animated.delay(740),
      ]),
    );

    sweepLoop.start();
    puffLoop.start();
    return () => {
      sweepLoop.stop();
      puffLoop.stop();
    };
  }, [reduceMotion, sweep, puff]);

  const haloSize = Math.round(size * 0.88);
  const broomW = Math.round(size * 0.44);
  const broomH = Math.round(size * 0.72);
  const panW = Math.round(size * 0.54);
  const panH = Math.round(size * 0.42);

  const broomTranslateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-size * 0.14, size * 0.04],
  });

  const broomTranslateY = sweep.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-size * 0.03, size * 0.01, -size * 0.01],
  });

  const broomRotate = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: ['16deg', '-14deg'],
  });

  const panTranslateY = sweep.interpolate({
    inputRange: [0, 0.75, 1],
    outputRange: [0, 0, -4],
  });

  const panRotate = sweep.interpolate({
    inputRange: [0, 0.75, 1],
    outputRange: ['0deg', '0deg', '3.5deg'],
  });

  const puffOpacity = puff.interpolate({
    inputRange: [0, 0.25, 0.8, 1],
    outputRange: [0, 0.95, 0.7, 0],
  });

  const puffTranslateX = puff.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 16],
  });

  const puffTranslateY = puff.interpolate({
    inputRange: [0, 1],
    outputRange: [6, -18],
  });

  const puffScale = puff.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.4, 1.1, 0.6],
  });

  return (
    <View style={[styles.stage, { width: size, height: size }]}>
      {/* Warm cream-gold circular halo */}
      <View
        style={[
          styles.halo,
          {
            width: haloSize,
            height: haloSize,
            borderRadius: haloSize / 2,
          },
        ]}
      />

      {/* Soft ground shadow */}
      <View
        style={[
          styles.groundShadow,
          {
            width: size * 0.68,
            height: Math.max(14, size * 0.07),
            bottom: size * 0.12,
          },
        ]}
      />

      {/* Dustpan on the right */}
      <Animated.View
        style={[
          styles.dustpanWrap,
          {
            right: size * 0.05,
            bottom: size * 0.14,
            transform: [{ translateY: panTranslateY }, { rotate: panRotate }],
          },
        ]}>
        <Image
          source={CLAY_DUSTPAN}
          style={{ width: panW, height: panH }}
          contentFit="contain"
          accessibilityLabel="3D clay dustpan"
        />
      </Animated.View>

      {/* Playful pastel dust puffs swept into the dustpan */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.puffGroup,
          {
            left: size * 0.4,
            bottom: size * 0.24,
            opacity: puffOpacity,
            transform: [
              { translateX: puffTranslateX },
              { translateY: puffTranslateY },
              { scale: puffScale },
            ],
          },
        ]}>
        <View style={[styles.puffDot, styles.puffLg, { backgroundColor: palette.yellow }]} />
        <View style={[styles.puffDot, styles.puffMd, { backgroundColor: palette.mint }]} />
        <View style={[styles.puffDot, styles.puffSm, { backgroundColor: palette.lavender }]} />
      </Animated.View>

      {/* Sweeping broom on the left */}
      <Animated.View
        style={[
          styles.broomWrap,
          {
            left: size * 0.14,
            bottom: size * 0.15,
            transform: [
              { translateX: broomTranslateX },
              { translateY: broomTranslateY },
              { rotate: broomRotate },
            ],
          },
        ]}>
        <Image
          source={CLAY_BROOM}
          style={{ width: broomW, height: broomH }}
          contentFit="contain"
          accessibilityLabel="3D clay broom sweeping"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  halo: {
    position: 'absolute',
    backgroundColor: '#FBF0D3',
  },
  groundShadow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(139, 115, 85, 0.12)',
  },
  dustpanWrap: {
    position: 'absolute',
  },
  broomWrap: {
    position: 'absolute',
  },
  puffGroup: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  puffDot: {
    borderRadius: 999,
  },
  puffLg: {
    width: 11,
    height: 11,
  },
  puffMd: {
    width: 8,
    height: 8,
    marginTop: -10,
  },
  puffSm: {
    width: 6,
    height: 6,
    marginTop: 4,
  },
});
