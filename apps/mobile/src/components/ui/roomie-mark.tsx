import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { palette, radii } from '@/theme';

const glowScales = Array.from({ length: 24 }, (_, index) => 1 - index / 29);

// A static local 3D illustration with an optional softly faded glow.
export function RoomieMark({ size = 112, glow = false }: { size?: number; glow?: boolean }) {
  const glowSize = size * 1.3;

  return (
    <View
      collapsable={false}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, { width: size, height: size }]}>
      {glow && (
        <View
          testID="roomie-house-glow"
          pointerEvents="none"
          style={[
            styles.glow,
            {
              width: glowSize,
              height: glowSize,
              top: (size - glowSize) / 2,
              left: (size - glowSize) / 2,
            },
          ]}>
          {glowScales.map((scale) => {
            const diameter = glowSize * scale;
            return (
              <View
                key={scale}
                style={[
                  styles.glowLayer,
                  {
                    width: diameter,
                    height: diameter,
                    top: (glowSize - diameter) / 2,
                    left: (glowSize - diameter) / 2,
                  },
                ]}
              />
            );
          })}
        </View>
      )}
      <View
        collapsable={false}
        testID="roomie-house"
        style={[styles.house, { width: size, height: size }]}>
        <Image
          testID="roomie-house-image"
          source={require('@/assets/images/roomie-house-3d.png')}
          contentFit="contain"
          transition={0}
          onError={({ error }) => {
            if (__DEV__) console.warn('Roomie house image failed to load:', error);
          }}
          accessible={false}
          style={{ width: size, height: size }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'relative', overflow: 'visible' },
  glow: { position: 'absolute', top: 0, left: 0, zIndex: 0 },
  house: { position: 'absolute', top: 0, left: 0, zIndex: 1 },
  glowLayer: {
    position: 'absolute',
    backgroundColor: palette.yellow,
    borderRadius: radii.pill,
    opacity: 0.035,
  },
});
