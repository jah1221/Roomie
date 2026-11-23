import { Redirect, Stack } from 'expo-router';
import { lightColors } from '@/theme';
import { useOnboarding } from '@/features/onboarding/onboarding-context';

export default function AuthLayout() {
  const { completed } = useOnboarding();
  if (!completed) return <Redirect href="/onboarding" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: lightColors.page } }} />;
}
