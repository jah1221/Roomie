import { Image, type ImageProps } from 'expo-image';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

export function FloatingClayIllustration({
  source,
  accessibilityLabel,
  size = 240,
  haloColor = '#FBF0D3',
  reduceMotion = false,
}: {
  source: ImageProps['source'];
  accessibilityLabel: string;
  size?: number;
  haloColor?: string;
  reduceMotion?: boolean;
}) {
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      floatAnim.setValue(0);
      return;
    }

    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, floatAnim]);

  const haloSize = Math.round(size * 0.88);
  const artSize = Math.round(size * 0.78);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -8],
  });

  const rotate = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-1.5deg', '1.5deg'],
  });

  const shadowScale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.88],
  });

  return (
    <View style={[styles.stage, { width: size, height: size }]}>
      <View
        style={[
          styles.halo,
          {
            width: haloSize,
            height: haloSize,
            borderRadius: haloSize / 2,
            backgroundColor: haloColor,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.groundShadow,
          {
            width: size * 0.54,
            height: Math.max(12, size * 0.06),
            bottom: size * 0.1,
            transform: [{ scaleX: shadowScale }],
          },
        ]}
      />
      <Animated.View style={{ transform: [{ translateY }, { rotate }] }}>
        <Image
          source={source}
          style={{ width: artSize, height: artSize }}
          contentFit="contain"
          accessibilityLabel={accessibilityLabel}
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
  },
  groundShadow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(139, 115, 85, 0.12)',
  },
});
