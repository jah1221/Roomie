import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/ui';
import { spacing, typography, useRoomieTheme } from '@/theme';

const ROOMIE_HERO_SCENE = require('../../../assets/images/roomie-house-scene-3d.png');
const ROOMIE_WORDMARK = require('../../../assets/images/roomie-wordmark-3d.png');

function hasRememberedSession(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return Boolean(window.localStorage.getItem('roomie_refresh_token'));
  } catch {
    return false;
  }
}

export function StartupGate({ onReady }: { onReady: () => void }) {
  const { colors } = useRoomieTheme();
  const skipSplash = hasRememberedSession();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(
    skipSplash ? 'ready' : 'loading',
  );
  const mounted = useRef(false);
  const attempt = useRef(0);

  const prepare = useCallback(async () => {
    if (skipSplash) {
      setState('ready');
      return;
    }
    const request = ++attempt.current;
    setState('loading');
    try {
      await Promise.all([
        Image.loadAsync(ROOMIE_HERO_SCENE),
        Image.loadAsync(ROOMIE_WORDMARK),
      ]);
      if (mounted.current && attempt.current === request) setState('ready');
    } catch {
      if (mounted.current && attempt.current === request) setState('error');
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void prepare();
    return () => {
      mounted.current = false;
      attempt.current += 1;
    };
  }, [prepare]);

  useEffect(() => {
    if (state === 'ready') onReady();
  }, [state, onReady]);

  const continueWithoutImage = () => {
    attempt.current += 1;
    setState('ready');
  };

  if (state === 'ready') return null;

  return (
    <View style={[styles.overlay, { backgroundColor: colors.page }]} accessibilityViewIsModal>
      {state === 'loading' ? (
        <View style={styles.centerStage}>
          <View style={styles.halo} />
          <Image
            source={ROOMIE_HERO_SCENE}
            style={styles.heroImage}
            contentFit="contain"
            accessibilityLabel="Loading Roomie"
          />
        </View>
      ) : (
        <View style={styles.errorContent}>
          <Text
            accessibilityRole="alert"
            style={[typography.body, styles.center, { color: colors.textSecondary }]}>
            The house illustration could not load. You can retry or continue using the app.
          </Text>
          <PrimaryButton
            label="Try again"
            onPress={() => void prepare()}
            style={styles.fullWidth}
          />
          <SecondaryButton
            label="Continue"
            onPress={continueWithoutImage}
            style={styles.fullWidth}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  centerStage: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#F9EFDA',
  },
  heroImage: {
    width: 240,
    height: 240,
  },
  errorContent: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: spacing.md,
  },
  fullWidth: { width: '100%' },
  center: { textAlign: 'center' },
});
