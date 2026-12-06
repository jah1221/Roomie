import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  ConfirmModal,
  PrimaryButton,
  StatusChip,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function OwnerAccountScreen() {
  const { colors } = useRoomieTheme();
  const { state: authState, logout } = useAuth();
  const { managedUnits } = useRoomieWorkspace();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      router.replace('/');
    } finally {
      setLoggingOut(false);
      setLogoutModalOpen(false);
    }
  };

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
              size={52}
            />
            <View style={styles.nameCol}>
              <Text
                numberOfLines={2}
                style={[typography.heading, { color: colors.text }]}>
                {authState.user?.displayName ?? 'Homeowner'}
              </Text>
              <Text
                numberOfLines={1}
                style={[typography.caption, { color: colors.textSecondary }]}>
                {authState.user?.email ?? ''}
              </Text>
            </View>
          </View>
          <StatusChip
            label={`${managedUnits.length} Unit${managedUnits.length === 1 ? '' : 's'}`}
            tone="warning"
          />
        </View>

        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Your dorm units, tenant records, and photo evidences stay saved when you log out.
        </Text>

        <View style={styles.actions}>
          <PrimaryButton
            label="Account Settings"
            onPress={() => router.push('/account-settings')}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setLogoutModalOpen(true)}
            style={({ pressed }) => [
              styles.logoutBtn,
              {
                backgroundColor: colors.dangerBg,
                borderColor: colors.dangerBorder,
              },
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}>
            <Text style={[typography.label, { color: colors.dangerText }]}>Log Out</Text>
          </Pressable>
        </View>
      </Card>

      <ConfirmModal
        visible={logoutModalOpen}
        tone="destructive"
        title="Log out of Roomie?"
        message="Your dorm units, schedules, and photo proofs stay safely saved. You can sign back in anytime."
        confirmLabel="Log Out"
        loading={loggingOut}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => void handleConfirmLogout()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  card: { gap: spacing.lg, padding: spacing.xl },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  nameCol: {
    flex: 1,
    gap: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm + 2,
    paddingTop: spacing.xs,
  },
  logoutBtn: {
    minHeight: 48,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
