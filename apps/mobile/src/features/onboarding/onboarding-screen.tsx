import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen, PrimaryButton, RoomieMark, SecondaryButton, TextButton } from '@/components/ui';
import { lightColors, palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

import { useOnboarding } from './onboarding-context';

const slides = [
  { title: 'Share the load', description: 'A happy home is a team effort. Keep chores in one place and make space for everyone to do their part.' },
  { title: 'Your schedule matters', description: 'Busy week? Let your household know when you are available, so chores can fit around real life.' },
  { title: 'Fairness everyone understands', description: 'See how responsibilities are shared, review the weekly plan together, and have a say before it starts.' },
] as const;

function OnboardingIllustration({ step, size }: { step: number; size: number }) {
  if (step === 0) return <RoomieMark size={size / 1.3} glow />;
  if (step === 1) return (
    <View style={[styles.calendar, { width: Math.min(240, size) }]}>
      <View style={styles.calendarTop}>
        <View style={styles.binding} /><View style={styles.binding} />
      </View>
      <View style={styles.week}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
          <View key={index} style={styles.calendarColumn}>
            <Text style={[typography.caption, { color: palette.charcoal }]}>{day}</Text>
            {[0, 1, 2].map((row) => <View key={row} style={[styles.calendarCell,
              { backgroundColor: [palette.lavender, palette.mint, palette.peach][(index + row) % 3] }]} />)}
          </View>
        ))}
      </View>
    </View>
  );
  return (
    <View style={[styles.balance, { width: Math.min(240, size) }]}>
      {['A', 'S', 'J'].map((initial, index) => (
        <View key={initial} style={styles.member}>
          <View style={[styles.avatar, { backgroundColor: [palette.lavender, palette.mint, palette.peach][index] }]}>
            <Text style={[typography.heading, { color: palette.charcoal }]}>{initial}</Text>
          </View>
          {[0, 1, 2].map((block) => <View key={block} style={[styles.effort,
            { backgroundColor: [palette.lavender, palette.mint, palette.peach][index] }]} />)}
        </View>
      ))}
      <View style={styles.balanceBase} />
    </View>
  );
}

export function OnboardingScreen() {
  const { colors } = useRoomieTheme();
  const { step, setStep, complete } = useOnboarding();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const contentWidth = Math.max(0, width - insets.left - insets.right - spacing.xxl * 2);
  const illustrationSize = Math.min(272, contentWidth, Math.max(160, (height - insets.top - insets.bottom) * 0.32));
  const [reduceMotion, setReduceMotion] = useState(true);
  const entrance = useRef(new Animated.Value(1)).current;
  const slide = slides[step];
  const finish = () => { complete(); router.push('/auth/sign-in'); };

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (active) setReduceMotion(enabled); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (reduceMotion) { entrance.setValue(1); return; }
    entrance.setValue(0.85);
    const animation = Animated.timing(entrance, {
      toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [step, reduceMotion, entrance]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setStep(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step, setStep]));

  return (
    <AppScreen contentContainerStyle={styles.screen}>
      <View style={styles.topBar}>
        <Text style={[typography.heading, { color: colors.text }]}>Roomie</Text>
        <TextButton label="Skip" accessibilityLabel="Skip onboarding" onPress={finish} />
      </View>
      <Animated.View style={[styles.slide, { opacity: entrance,
        transform: [{ translateY: entrance.interpolate({ inputRange: [0.85, 1], outputRange: [8, 0], extrapolate: 'clamp' }) }] }]}>
        <View style={[styles.illustration, { minHeight: illustrationSize }]} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <OnboardingIllustration step={step} size={illustrationSize} />
        </View>
        <View style={styles.copy} accessibilityLiveRegion="polite">
          <Text accessibilityRole="header" style={[typography.display, styles.center, { color: colors.text }]}>{slide.title}</Text>
          <Text style={[typography.body, styles.center, { color: colors.textSecondary }]}>{slide.description}</Text>
        </View>
      </Animated.View>
      <View style={styles.controls}>
        <View accessible accessibilityLabel={`Step ${step + 1} of 3`} accessibilityLiveRegion="polite" style={styles.progress}>
          {slides.map((_, index) => <View key={index} style={[styles.dot,
            { width: index === step ? 28 : 8, backgroundColor: index === step ? colors.primary : colors.border }]} />)}
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>{step + 1} of 3</Text>
        </View>
        <View style={[styles.buttonRow, (contentWidth < 280 || fontScale > 1.3) && styles.stackedButtons]}>
          <SecondaryButton label="Back" accessibilityLabel={step > 0 ? 'Previous onboarding slide' : 'Back to welcome'}
            onPress={() => step > 0 ? setStep(step - 1) : router.replace('/')} style={styles.back} />
          <PrimaryButton label={step === 2 ? 'Get started' : 'Next'}
            accessibilityLabel={step === 2 ? 'Continue to email login' : 'Next onboarding slide'}
            onPress={() => step === 2 ? finish() : setStep(step + 1)} style={styles.next} />
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { maxWidth: 440, gap: spacing.xxl },
  slide: { flexGrow: 1, justifyContent: 'center', gap: spacing.xxl, paddingVertical: spacing.lg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  illustration: { alignItems: 'center', justifyContent: 'center' },
  copy: { gap: spacing.md },
  center: { textAlign: 'center' },
  controls: { gap: spacing.lg },
  progress: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  dot: { height: 8, borderRadius: radii.pill },
  buttonRow: { flexDirection: 'row', gap: spacing.md },
  stackedButtons: { flexDirection: 'column' },
  back: { flex: 1 },
  next: { flex: 2 },
  calendar: { width: 240, maxWidth: '100%', borderRadius: radii.hero, backgroundColor: lightColors.card, padding: spacing.lg, borderWidth: 1, borderColor: lightColors.border },
  calendarTop: { height: 36, backgroundColor: palette.yellow, borderRadius: radii.control, flexDirection: 'row', justifyContent: 'space-around', marginBottom: spacing.lg },
  binding: { width: 8, height: 20, backgroundColor: palette.charcoal, borderRadius: radii.pill, marginTop: -6 },
  week: { flexDirection: 'row', gap: spacing.xs },
  calendarColumn: { flex: 1, alignItems: 'center', gap: spacing.sm },
  calendarCell: { width: '100%', aspectRatio: 1, borderRadius: 5 },
  balance: { width: 240, maxWidth: '100%', flexDirection: 'row', justifyContent: 'space-around', gap: spacing.lg, paddingBottom: spacing.xl },
  member: { flex: 1, alignItems: 'center', gap: spacing.sm },
  avatar: { width: 48, height: 48, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  effort: { height: 20, width: '100%', borderRadius: 6 },
  balanceBase: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 8, borderRadius: radii.pill, backgroundColor: palette.yellow },
});
