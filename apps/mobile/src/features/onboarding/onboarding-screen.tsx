import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View } from 'react-native';

import { AppScreen, PrimaryButton, RoomieMark, SecondaryButton, TextButton } from '@/components/ui';
import { lightColors, palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

import { useOnboarding } from './onboarding-context';

const slides = [
  { title: 'Share the load', description: 'A happy home is a team effort. Keep chores in one place and make space for everyone to do their part.' },
  { title: 'Your schedule matters', description: 'Busy week? Let your household know when you are available, so chores can fit around real life.' },
  { title: 'Fairness everyone understands', description: 'See how responsibilities are shared, review the weekly plan together, and have a say before it starts.' },
] as const;

function OnboardingIllustration({ step }: { step: number }) {
  if (step === 0) return <RoomieMark size={208} glow />;
  if (step === 1) return (
    <View style={styles.calendar}>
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
    <View style={styles.balance}>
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
  const { complete } = useOnboarding();
  const [step, setStep] = useState(0);
  const slide = slides[step];
  const finish = () => { complete(); router.replace('/auth/sign-in'); };

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setStep((current) => current - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step]));

  return (
    <AppScreen contentContainerStyle={styles.screen}>
      <View style={styles.topBar}>
        <Text style={[typography.heading, { color: colors.text }]}>Roomie</Text>
        <TextButton label="Skip" accessibilityLabel="Skip onboarding" onPress={finish} />
      </View>
      <View style={styles.illustration} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <OnboardingIllustration step={step} />
      </View>
      <View style={styles.copy} accessibilityLiveRegion="polite">
        <Text accessibilityRole="header" style={[typography.display, styles.center, { color: colors.text }]}>{slide.title}</Text>
        <Text style={[typography.body, styles.center, { color: colors.textSecondary }]}>{slide.description}</Text>
      </View>
      <View style={styles.controls}>
        <View accessible accessibilityLabel={`Step ${step + 1} of 3`} style={styles.progress}>
          {slides.map((_, index) => <View key={index} style={[styles.dot,
            { width: index === step ? 28 : 8, backgroundColor: index === step ? colors.primary : colors.border }]} />)}
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>{step + 1} of 3</Text>
        </View>
        <View style={styles.buttonRow}>
          <SecondaryButton label="Back" onPress={() => step > 0 ? setStep(step - 1) : router.replace('/')} style={styles.back} />
          <PrimaryButton label={step === 2 ? 'Get started' : 'Next'}
            onPress={() => step === 2 ? finish() : setStep(step + 1)} style={styles.next} />
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { maxWidth: 440, justifyContent: 'space-between', gap: spacing.xxl },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  illustration: { minHeight: 208, alignItems: 'center', justifyContent: 'center' },
  copy: { gap: spacing.md },
  center: { textAlign: 'center' },
  controls: { gap: spacing.lg },
  progress: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  dot: { height: 8, borderRadius: radii.pill },
  buttonRow: { flexDirection: 'row', gap: spacing.md },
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
