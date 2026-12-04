import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  SecondaryButton,
  StatusChip,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { spacing, typography, useRoomieTheme } from '@/theme';

export default function OwnerAccountScreen() {
  const { colors } = useRoomieTheme();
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
          label="Log Out"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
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
