import { StyleSheet, Text, View } from 'react-native';

import { router } from 'expo-router';

import { AppScreen, Card, PrimaryButton, RoomieMark, SecondaryButton, TextButton } from '@/components/ui';
import { spacing, typography, useRoomieTheme } from '@/theme';

export default function HomeScreen() {
  const { colors } = useRoomieTheme();

  return (
    <AppScreen tabbed contentContainerStyle={styles.content}>
      <View style={styles.brand}>
        <Text style={[typography.heading, styles.wordmark, { color: colors.text }]}>Roomie</Text>
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.hero}>
          <RoomieMark size={232} glow />
        </View>
      </View>

      <View style={styles.introduction}>
        <Text accessibilityRole="header" style={[typography.display, styles.centerText, { color: colors.text }]}>
          Welcome to Roomie!
        </Text>
        <Text style={[typography.body, styles.centerText, { color: colors.textSecondary }]}>
          A fairer way to share household responsibilities.
        </Text>
      </View>

      <Card style={styles.card}>
        <Text style={[typography.body, styles.centerText, { color: colors.textSecondary }]}>
          Organize chores, manage schedules, and share responsibilities fairly with your housemates.
        </Text>
      </Card>

      <View style={styles.actions}>
        <PrimaryButton label="Get started" onPress={() => router.push('/onboarding')} />
        <SecondaryButton label="Sign in with email" onPress={() => router.push('/auth/sign-in')} />
        <TextButton label="See how Roomie works" onPress={() => router.push('/onboarding')} />
      </View>

      <Text style={[typography.supporting, styles.centerText, { color: colors.textSecondary }]}>
        Your home. Your team. Our balance.
      </Text>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center', gap: spacing.xxl, maxWidth: 440 },
  brand: { alignItems: 'center', gap: spacing.xxl },
  wordmark: { letterSpacing: -0.4 },
  hero: { width: 232, height: 232, alignItems: 'center', justifyContent: 'center' },
  introduction: { alignItems: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  card: { width: '100%', paddingVertical: spacing.xl },
  actions: { gap: spacing.md },
});
