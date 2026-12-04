import { Redirect, Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, spacing, useRoomieTheme } from '@/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

const homeFabActiveShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 8px 18px rgba(212, 160, 23, 0.36), inset 0px 2px 3px rgba(255, 255, 255, 0.65), inset 0px -3px 5px rgba(176, 125, 10, 0.22)',
      } as const)
    : undefined;

const homeFabIdleShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 6px 14px rgba(139, 115, 85, 0.16), inset 0px 2px 3px rgba(255, 255, 255, 0.9), inset 0px -2px 4px rgba(186, 154, 92, 0.15)',
      } as const)
    : undefined;

function TabIcon({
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

function CenterHomeIcon({ focused }: { focused: boolean }) {
  return (
    <View style={styles.centerSlot}>
      <View
        style={[
          styles.homeFab,
          focused ? styles.homeFabActive : styles.homeFabIdle,
          focused ? homeFabActiveShadow : homeFabIdleShadow,
        ]}>
        <SymbolView
          name={{ ios: 'house.fill', android: 'home', web: 'home' }}
          tintColor={focused ? palette.charcoal : '#6B5836'}
          size={24}
        />
      </View>
    </View>
  );
}

export const unstable_settings = {
  initialRouteName: 'home',
};

export default function DormTabsLayout() {
  const { colors } = useRoomieTheme();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, state: authState } = useAuth();
  const { household, hydrated } = useRoomieWorkspace();

  if (authState.hydrating || (isAuthenticated && !hydrated)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.page }}>
        <ActivityIndicator size="large" color={colors.text} />
      </View>
    );
  }

  if (!isAuthenticated) return <Redirect href="/auth/sign-in" />;
  if (!household) return <Redirect href="/household" />;
  if (household.membershipStatus === 'PENDING') return <Redirect href="/household/pending" />;
  if (household.myRole === 'ADMIN' && !household.adminParticipatesInChores) {
    return <Redirect href="/(owner)/units" />;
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
          backgroundColor: colors.card,
          borderTopColor: '#EFE9DD',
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
        name="chores"
        options={{
          title: 'Chores',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={{ ios: 'checklist', android: 'checklist', web: 'checklist' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: 'Schedule',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <CenterHomeIcon focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="fairness"
        options={{
          title: 'Fairness',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="members"
        options={{
          title: 'Household',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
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
  homeFab: {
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
  homeFabActive: {
    backgroundColor: palette.yellow,
  },
  homeFabIdle: {
    backgroundColor: '#FFF4CC',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
