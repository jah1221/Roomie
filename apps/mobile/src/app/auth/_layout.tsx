import { Stack } from 'expo-router';
import { lightColors } from '@/theme';
import { DemoAuthProvider } from '@/features/auth/demo-auth-context';

export default function AuthLayout() {
  return <DemoAuthProvider><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: lightColors.page } }} /></DemoAuthProvider>;
}
