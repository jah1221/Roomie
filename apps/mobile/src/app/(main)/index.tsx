import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen, Card, PrimaryButton, RoomieMark, TextButton } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { spacing, typography, useRoomieTheme } from '@/theme';

export default function HomeScreen() {
  const { colors } = useRoomieTheme();
  const { isAuthenticated, state: authState } = useAuth();
  const { household, isHomeowner, hydrated: workspaceHydrated } = useRoomieWorkspace();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  if (authState.hydrating || (isAuthenticated && !workspaceHydrated)) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: colors.page }]}>
        <ActivityIndicator size="large" color={colors.text} />
      </View>
    );
  }

  if (isAuthenticated) {
    if (!authState.user?.profileCompleted) return <Redirect href="/auth/profile" />;
    if (isHomeowner) return <Redirect href="/(owner)/units" />;
    if (household?.membershipStatus === 'ACTIVE') return <Redirect href="/(dorm)/home" />;
    if (household?.membershipStatus === 'PENDING') return <Redirect href="/household/pending" />;
    return <Redirect href="/household" />;
  }
  const availableWidth = Math.max(0, width - insets.left - insets.right - spacing.xxl * 2);
  const availableHeight = height - insets.top - insets.bottom;
  const compact = availableWidth < 320 || availableHeight < 700;
  // Leave room for the illustration's glow, including in narrow split-screen windows.
  const heroSize = Math.min(280, availableWidth / 1.3, Math.max(112, availableHeight * 0.36));

  return (
    <AppScreen tabbed contentContainerStyle={[styles.content, compact && styles.compactContent]}>
      <Text accessibilityRole="header" style={[typography.display, styles.centerText, styles.fullWidth, { color: colors.text }]}>
        Welcome to Roomie!
      </Text>

      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.hero, { height: heroSize * 1.3 }]}>
        <RoomieMark size={heroSize} glow />
      </View>

      <Text style={[typography.body, styles.centerText, styles.fullWidth, { color: colors.textSecondary }]}>
        A fairer way to share household responsibilities.
      </Text>

      <Card style={styles.card}>
        <Text style={[typography.body, styles.centerText, { color: colors.textSecondary }]}>
          Organize chores, manage schedules, and share responsibilities fairly with your housemates.
        </Text>
      </Card>

      <PrimaryButton label="Get started" style={styles.fullWidth} onPress={() => router.push('/onboarding')} />

      <TextButton label="Already have an account? Sign in" onPress={() => router.push('/auth/sign-in')} />

      <Text style={[typography.supporting, styles.centerText, styles.fullWidth, { color: colors.textSecondary }]}>
        Your home. Your team. Our balance.
      </Text>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { justifyContent: 'center', alignItems: 'center', gap: spacing.xxl, maxWidth: 440 },
  compactContent: { gap: spacing.lg },
  hero: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  fullWidth: { width: '100%' },
  centerText: { textAlign: 'center' },
  card: { width: '100%', paddingVertical: spacing.xl },
});
