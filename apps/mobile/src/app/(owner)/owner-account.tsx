import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ChangeEmailCard } from '@/features/auth/change-email-card';
import { useRoomieWorkspace } from '@/features/household/household-context';
import {
  spacing,
  typography,
  useRoomieTheme,
  useThemePreference,
  type ThemePreference,
} from '@/theme';

const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const satisfies ReadonlyArray<{ value: ThemePreference; label: string }>;

export default function OwnerAccountScreen() {
  const { colors } = useRoomieTheme();
  const { preference, setPreference } = useThemePreference();
  const { state: authState, logout } = useAuth();
  const { managedUnits } = useRoomieWorkspace();

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Homeowner Account"
        highlightWord="Account"
        subtitle={authState.user?.email ?? ''}
      />

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.profileRow}>
            <UserAvatar
              displayName={authState.user?.displayName ?? 'Homeowner'}
              avatarId={authState.user?.avatarId}
              avatarBg={authState.user?.avatarBg}
              photoUrl={authState.user?.photoUrl}
              size={48}
            />
            <Text
              numberOfLines={2}
              style={[typography.heading, { color: colors.text, flexShrink: 1 }]}>
              {authState.user?.displayName ?? 'Homeowner'}
            </Text>
          </View>
          <StatusChip label={`${managedUnits.length} Unit${managedUnits.length === 1 ? '' : 's'}`} tone="warning" />
        </View>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Your dorm units, tenant records, and photo evidences stay saved when you log out.
        </Text>
        <SecondaryButton
          label="Edit Profile & Account Settings"
          onPress={() => router.push('/account-settings')}
        />
        <SecondaryButton
          label="Log Out"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
        />
      </Card>

      <ChangeEmailCard />

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Appearance</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Switch between warm light clay and cozy dark claymorphism.
        </Text>
        <SegmentedPills
          options={APPEARANCE_OPTIONS}
          value={preference}
          onChange={setPreference}
        />
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  card: { gap: spacing.md + 2, padding: spacing.xl },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
