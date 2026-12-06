import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthProvider } from '@/features/auth/auth-context';
import { RoomieWorkspaceProvider } from '@/features/household/household-context';
import { LiveNotificationBanner } from '@/features/notifications/live-notification-banner';
import { NotificationsProvider } from '@/features/notifications/notifications-context';
import { OnboardingProvider } from '@/features/onboarding/onboarding-context';
import { StartupGate } from '@/features/onboarding/startup-gate';
import { PwaInstallBanner } from '@/features/pwa/pwa-install-banner';
import { RoomieThemeProvider, useRoomieTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export const unstable_settings = {
  initialRouteName: '(main)',
};

function RootNavigatorShell() {
  const [startupReady, setStartupReady] = useState(false);
  const { mode, colors } = useRoomieTheme();

  return (
    <ThemeProvider value={mode === 'dark' ? DarkTheme : DefaultTheme}>
      <OnboardingProvider>
        <AuthProvider>
          <NotificationsProvider>
            <RoomieWorkspaceProvider>
              <View
                style={{ flex: 1, backgroundColor: colors.page }}
                onLayout={() => {
                  void SplashScreen.hideAsync().catch(() => undefined);
                }}>
                <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
                <View
                  style={{ flex: 1, display: startupReady ? 'flex' : 'none' }}
                  pointerEvents={startupReady ? 'auto' : 'none'}
                  accessibilityElementsHidden={!startupReady}
                  importantForAccessibility={startupReady ? 'auto' : 'no-hide-descendants'}>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      animation: 'fade_from_bottom',
                      contentStyle: { backgroundColor: colors.page },
                    }}>
                    <Stack.Screen name="(main)" />
                    <Stack.Screen name="onboarding" />
                    <Stack.Screen name="auth" />
                    <Stack.Screen name="household" />
                    <Stack.Screen name="(owner)" />
                    <Stack.Screen name="unit-monitor" />
                    <Stack.Screen name="notifications" />
                    <Stack.Screen name="account-settings" />
                    <Stack.Screen name="(dorm)" />
                  </Stack>
                </View>
                <StartupGate onReady={() => setStartupReady(true)} />
                {startupReady && <LiveNotificationBanner />}
                {startupReady && <PwaInstallBanner />}
              </View>
            </RoomieWorkspaceProvider>
          </NotificationsProvider>
        </AuthProvider>
      </OnboardingProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <RoomieThemeProvider>
      <RootNavigatorShell />
    </RoomieThemeProvider>
  );
}
