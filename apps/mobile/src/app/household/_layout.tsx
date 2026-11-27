import { Stack } from 'expo-router';
import { useRoomieTheme } from '@/theme';

export default function HouseholdLayout() {
  const { colors } = useRoomieTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.page },
      }}
    />
  );
}
