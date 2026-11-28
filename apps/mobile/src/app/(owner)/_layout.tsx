import { Redirect, Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, radii, spacing, useRoomieTheme } from '@/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

function OwnerTabIcon({
  name,
  focused,
  color,
}: {
  name: SymbolName;
  focused: boolean;
  color: ColorValue;
}) {
  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      <SymbolView name={name} tintColor={color} size={20} />
    </View>
  );
}

export default function OwnerTabsLayout() {
  const { colors } = useRoomieTheme();
  const { isAuthenticated } = useAuth();
  const { hydrated, isHomeowner, managedUnits } = useRoomieWorkspace();

  if (!isAuthenticated) return <Redirect href="/auth/sign-in" />;
  if (hydrated && !isHomeowner && managedUnits.length === 0) {
    return <Redirect href="/household" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: '#EFE9DD',
          borderTopWidth: 1,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          height: 72,
          paddingTop: spacing.xs + 2,
          paddingBottom: spacing.sm,
          shadowColor: '#8B7355',
          shadowOpacity: 0.08,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: -4 },
          elevation: 8,
        },
      }}>
      <Tabs.Screen
        name="units"
        options={{
          title: 'Units',
          tabBarIcon: ({ color, focused }) => (
            <OwnerTabIcon
              name={{ ios: 'building.2.fill', android: 'apartment', web: 'apartment' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="evidences"
        options={{
          title: 'Evidences',
          tabBarIcon: ({ color, focused }) => (
            <OwnerTabIcon
              name={{ ios: 'photo.on.rectangle.angled', android: 'photo_library', web: 'photo_library' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="owner-account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, focused }) => (
            <OwnerTabIcon
              name={{ ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: '#FBE49B',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
