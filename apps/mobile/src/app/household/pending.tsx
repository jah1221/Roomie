import { Redirect, router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import {
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { AuthHeader, authStyles } from '@/features/auth/auth-shared';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { typography, useRoomieTheme } from '@/theme';

export default function PendingApprovalScreen() {
  const { colors } = useRoomieTheme();
  const { logout } = useAuth();
  const { household, loading, refreshWorkspace } = useRoomieWorkspace();

  if (!household) return <Redirect href="/household" />;
  if (household.membershipStatus === 'ACTIVE') return <Redirect href="/(dorm)/home" />;

  return (
    <AppScreen contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Waiting for approval"
        highlightWord="approval"
        subtitle={`Your request to join ${household.name} has been sent to the homeowner.`}
        compact
      />

      <Card style={authStyles.form}>
        <StatusChip label="Pending Homeowner Approval" tone="warning" />
        <Text style={[typography.supporting, { color: colors.textSecondary, lineHeight: 20 }]}>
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
          label="Switch Account"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
        />
      </Card>
    </AppScreen>
  );
}
