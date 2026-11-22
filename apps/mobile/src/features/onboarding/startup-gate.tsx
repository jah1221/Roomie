import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, RoomieMark, SecondaryButton } from '@/components/ui';
import { spacing, typography, useRoomieTheme } from '@/theme';

export function StartupGate({ onReady }: { onReady: () => void }) {
  const { colors } = useRoomieTheme();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const mounted = useRef(false);
  const attempt = useRef(0);
  const prepare = useCallback(async () => {
    const request = ++attempt.current;
    setState('loading');
    try {
      await Image.loadAsync(require('@/assets/images/roomie-house-3d.png'));
      if (mounted.current && attempt.current === request) setState('ready');
    } catch {
      if (mounted.current && attempt.current === request) setState('error');
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void prepare();
    return () => { mounted.current = false; attempt.current += 1; };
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
      <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <RoomieMark size={160} />
        <Text accessibilityRole="header" style={[typography.display, { color: colors.text }]}>Roomie</Text>
        {state === 'loading' ? (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.text} />
            <Text style={[typography.body, { color: colors.textSecondary }]}>Getting your home ready...</Text>
            <SecondaryButton label="Continue while it loads" onPress={continueWithoutImage} />
          </View>
        ) : (
          <>
            <Text accessibilityRole="alert" style={[typography.body, styles.center, { color: colors.textSecondary }]}>
              The house illustration could not load. You can retry or continue using the app.
            </Text>
            <PrimaryButton label="Try again" onPress={() => void prepare()} style={styles.fullWidth} />
            <SecondaryButton label="Continue without illustration" onPress={continueWithoutImage} style={styles.fullWidth} />
          </>
        )}
      </View>
      </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 1000 },
  safeArea: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: spacing.xxl },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', alignItems: 'center', gap: spacing.xl },
  loading: { width: '100%', alignItems: 'center', gap: spacing.md },
  fullWidth: { width: '100%' },
  center: { textAlign: 'center' },
});
