import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { View } from 'react-native';

import { OnboardingProvider } from '@/features/onboarding/onboarding-context';
import { DemoAuthProvider } from '@/features/auth/demo-auth-context';
import { StartupGate } from '@/features/onboarding/startup-gate';
import { lightColors } from '@/theme';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [startupReady, setStartupReady] = useState(false);
  return (
    <ThemeProvider value={DefaultTheme}>
      <OnboardingProvider>
      <DemoAuthProvider>
      <View style={{ flex: 1, backgroundColor: lightColors.page }}
        onLayout={() => { void SplashScreen.hideAsync().catch(() => undefined); }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, display: startupReady ? 'flex' : 'none' }} pointerEvents={startupReady ? 'auto' : 'none'}
        accessibilityElementsHidden={!startupReady}
        importantForAccessibility={startupReady ? 'auto' : 'no-hide-descendants'}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: lightColors.page } }}>
        <Stack.Screen name="(main)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="auth" />
      </Stack>
      </View>
      <StartupGate onReady={() => setStartupReady(true)} />
      </View>
      </DemoAuthProvider>
      </OnboardingProvider>
    </ThemeProvider>
  );
}
