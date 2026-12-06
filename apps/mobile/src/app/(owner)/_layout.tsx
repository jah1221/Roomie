import { Redirect, Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen, DashboardSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, spacing, useRoomieTheme } from '@/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

export const unstable_settings = {
  initialRouteName: 'units',
};

const unitsFabActiveShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 8px 18px rgba(212, 160, 23, 0.36), inset 0px 2px 3px rgba(255, 255, 255, 0.65), inset 0px -3px 5px rgba(176, 125, 10, 0.22)',
      } as const)
    : undefined;

const unitsFabIdleShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 6px 14px rgba(139, 115, 85, 0.16), inset 0px 2px 3px rgba(255, 255, 255, 0.9), inset 0px -2px 4px rgba(186, 154, 92, 0.15)',
      } as const)
    : undefined;

function OwnerTabIcon({
  name,
  focused,
  color,
}: {
  name: SymbolName;
  focused: boolean;
  color: ColorValue;
}) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  return (
    <View
      style={[
        styles.iconPill,
        focused && { backgroundColor: isDark ? colors.warningBg : '#FBE49B' },
      ]}>
      <SymbolView
        name={name}
        tintColor={focused && isDark ? colors.primary : color}
        size={20}
      />
    </View>
  );
}

function CenterUnitsIcon({ focused }: { focused: boolean }) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  return (
    <View style={styles.centerSlot}>
      <View
        style={[
          styles.unitsFab,
          isDark && { shadowOpacity: 0, elevation: 0 },
          {
            backgroundColor: focused ? colors.primary : colors.navFabIdle,
            borderColor: colors.navFabRing,
          },
          !isDark && (focused ? unitsFabActiveShadow : unitsFabIdleShadow),
        ]}>
        <SymbolView
          name={{ ios: 'building.2.fill', android: 'apartment', web: 'apartment' }}
          tintColor={focused ? palette.charcoal : colors.navFabIdleIcon}
          size={24}
        />
      </View>
    </View>
  );
}

export default function OwnerTabsLayout() {
  const { colors } = useRoomieTheme();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, state: authState } = useAuth();
  const { hydrated, isHomeowner, managedUnits } = useRoomieWorkspace();

  if (authState.hydrating || (isAuthenticated && !hydrated)) {
    return (
      <AppScreen wide>
        <DashboardSkeleton cards={2} />
      </AppScreen>
    );
  }

  if (!isAuthenticated) return <Redirect href="/auth/sign-in" />;
  if (hydrated && !isHomeowner && managedUnits.length === 0) {
    return <Redirect href="/household" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.pillBorder,
          borderTopWidth: 1,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          height: 74 + insets.bottom,
          paddingTop: spacing.xs + 2,
          paddingBottom: Math.max(spacing.sm, insets.bottom),
          overflow: 'visible',
          shadowColor: '#8B7355',
          shadowOpacity: 0.08,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: -4 },
          elevation: 8,
        },
      }}>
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
        name="units"
        options={{
          title: 'Units',
          tabBarIcon: ({ focused }) => <CenterUnitsIcon focused={focused} />,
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
  centerSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -25,
    marginBottom: 4,
    zIndex: 10,
  },
  unitsFab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#B07D0A',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 12,
  },
  unitsFabActive: {
    backgroundColor: palette.yellow,
  },
  unitsFabIdle: {
    backgroundColor: '#FFF4CC',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
