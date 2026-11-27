import { router } from 'expo-router';
import { Alert, Share, StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
  TextButton,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function DormMembersScreen() {
  const { colors } = useRoomieTheme();
  const { logout } = useAuth();
  const {
    household,
    toggleAdminParticipation,
    approvePendingMember,
    leaveHousehold,
    markNotificationRead,
  } = useRoomieWorkspace();

  if (!household) return null;

  const activeCount = household.members.filter((m) => m.status === 'ACTIVE').length;
  const unreadCount = household.notifications.filter((n) => !n.read).length;

  const handleShareInvite = async () => {
    try {
      await Share.share({
        message: `Join our dorm "${household.name}" on Roomie using invite code: ${household.inviteCode}`,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const confirmLeave = () => {
    Alert.alert(
      'Leave Household?',
      'Your roommates and the homeowner will be notified immediately. No admin approval is required, and your completed chore history is preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave Now',
          style: 'destructive',
          onPress: () => {
            leaveHousehold();
            router.replace('/household');
          },
        },
      ],
    );
  };

  return (
    <AppScreen tabbed contentContainerStyle={styles.container}>
      <AppHeader
        title="Household"
        subtitle={`${household.name} • ${activeCount}/10 active members`}
      />

      <Card style={[styles.card, styles.inviteCard]}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Dorm Invite Code</Text>
          <StatusChip label="Pending Approval" tone="info" />
        </View>
        <Text style={[typography.display, styles.inviteCode, { color: colors.text }]}>
          {household.inviteCode}
        </Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Share this code with student renters. New requests appear below for homeowner approval.
        </Text>
        <PrimaryButton label="Share Invite Code" onPress={() => void handleShareInvite()} />
      </Card>

      {household.myRole === 'ADMIN' && (
        <Card style={styles.card}>
          <Text style={[typography.heading, { color: colors.text }]}>Homeowner Settings</Text>
          <View style={styles.toggleRow}>
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]}>
                I also live here &amp; share chores
              </Text>
              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                Toggle on to include yourself in the chore rotation and fairness chart.
              </Text>
            </View>
            <Switch
              value={household.adminParticipatesInChores}
              onValueChange={toggleAdminParticipation}
            />
          </View>
        </Card>
      )}

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Members</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {activeCount}/10
          </Text>
        </View>
        {household.members.map((member) => (
          <View key={member.id} style={[styles.memberRow, { borderColor: colors.border }]}>
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]}>{member.name}</Text>
              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {member.role === 'ADMIN'
                  ? member.participatesInChores
                    ? 'Homeowner • Shares chores'
                    : 'Homeowner • Manager only'
                  : 'Student Renter'}
              </Text>
            </View>
            {member.status === 'PENDING' && household.myRole === 'ADMIN' ? (
              <SecondaryButton label="Approve" onPress={() => approvePendingMember(member.id)} />
            ) : (
              <StatusChip
                label={member.status}
                tone={member.status === 'ACTIVE' ? 'success' : 'warning'}
              />
            )}
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Notifications</Text>
          {unreadCount > 0 && <StatusChip label={`${unreadCount} new`} tone="warning" />}
        </View>
        {household.notifications.map((notif) => (
          <View key={notif.id} style={[styles.memberRow, { borderColor: colors.border }]}>
            {!notif.read && <View style={styles.unreadDot} />}
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]}>{notif.title}</Text>
              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {notif.body}
              </Text>
            </View>
            {!notif.read && (
              <TextButton label="Read" onPress={() => markNotificationRead(notif.id)} />
            )}
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Account &amp; Departure</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Leaving notifies your roommates and the homeowner automatically — no admin approval is
          required.
        </Text>
        <SecondaryButton label="Leave Household" onPress={confirmLeave} />
        <TextButton
          label="Sign Out"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
        />
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl },
  inviteCard: { backgroundColor: '#FFF9E6', borderColor: palette.yellow },
  inviteCode: { letterSpacing: 4 },
  flex: { flex: 1, gap: spacing.xs },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: palette.yellow,
  },
});
