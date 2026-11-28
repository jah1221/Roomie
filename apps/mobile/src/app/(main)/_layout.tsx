import { Stack } from 'expo-router';

import { lightColors } from '@/theme';

export default function MainLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: lightColors.page },
      }}
    />
  );
}
