import { Redirect, Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View, type ColorValue } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, radii, spacing, useRoomieTheme } from '@/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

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

export default function DormTabsLayout() {
  const { colors } = useRoomieTheme();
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
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={{ ios: 'house.fill', android: 'home', web: 'home' }}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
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
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
