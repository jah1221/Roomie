import { Redirect, router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { spacing, typography, useRoomieTheme } from '@/theme';

export default function PendingApprovalScreen() {
  const { colors } = useRoomieTheme();
  const { logout } = useAuth();
  const { household, loading, refreshWorkspace } = useRoomieWorkspace();

  if (!household) return <Redirect href="/household" />;
  if (household.membershipStatus === 'ACTIVE') return <Redirect href="/(dorm)/home" />;

  return (
    <AppScreen contentContainerStyle={styles.container}>
      <AppHeader
        title="Waiting for approval"
        subtitle={`Your request to join ${household.name} has been sent to the homeowner.`}
      />

      <Card style={styles.card}>
        <StatusChip label="Pending Homeowner Approval" tone="warning" />
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          For privacy, dorm chores and roommate availability stay hidden until the homeowner
          approves your membership.
        </Text>
        <PrimaryButton
          label="Refresh Approval Status"
          loading={loading}
          loadingLabel="Checking..."
          onPress={() => void refreshWorkspace()}
        />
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
  card: { gap: spacing.md },
});
