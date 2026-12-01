import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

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
import { useNotifications } from '@/features/notifications/notifications-context';
import { shareInviteCode } from '@/features/pwa/share-invite';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function DormMembersScreen() {
  const { colors } = useRoomieTheme();
  const { logout } = useAuth();
  const {
    household,
    toggleAdminParticipation,
    leaveHousehold,
    removeMember,
  } = useRoomieWorkspace();
  const { notifications, unreadCount, markRead } = useNotifications();

  const [copied, setCopied] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [actionError, setActionError] = useState('');

  if (!household) return null;

  const activeCount = household.members.filter((m) => m.status === 'ACTIVE').length;

  const handleShareInvite = async () => {
    const outcome = await shareInviteCode(household.name, household.inviteCode);
    if (outcome === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const confirmRemoveMember = (memberId: string, name: string) => {
    const runRemoval = async () => {
      setRemovingId(memberId);
      setActionError('');
      try {
        await removeMember(memberId);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not remove tenant.');
      } finally {
        setRemovingId(null);
      }
    };
    const msg = `Remove ${name} from ${household.name}? Their unfinished chores will be marked unresolved for reassignment.`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(msg)) {
        void runRemoval();
      }
      return;
    }
    Alert.alert('Remove Tenant?', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void runRemoval() },
    ]);
  };

  const confirmLeave = () => {
    const runLeave = async () => {
      setLeaving(true);
      setActionError('');
      try {
        await leaveHousehold();
        router.replace('/household');
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Could not leave household.');
      } finally {
        setLeaving(false);
      }
    };

    const msg =
      'Your roommates and the homeowner will be notified immediately. No admin approval is required, and your completed chore history is preserved.';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Leave Household?\n\n${msg}`)) {
        void runLeave();
      }
      return;
    }

    Alert.alert('Leave Household?', msg, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave Now',
        style: 'destructive',
        onPress: () => void runLeave(),
      },
    ]);
  };

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Household"
        highlightWord="Household"
        subtitle={`${household.name} • ${activeCount}/10 active members`}
      />

      {household.myRole === 'ADMIN' && Boolean(household.inviteCode) && (
        <Card variant="highlight" style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={[typography.heading, { color: colors.text }]}>Dorm Invite Code</Text>
            <StatusChip label="Instant Join" tone="success" />
          </View>
          <Text selectable style={[typography.display, styles.inviteCode, { color: colors.text }]}>
            {household.inviteCode}
          </Text>
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            Share this code with your tenants. Anyone with this code joins the dorm right away.
          </Text>
          <PrimaryButton
            label={copied ? '✓ Invite Code Copied!' : 'Copy / Share Invite Code'}
            onPress={() => void handleShareInvite()}
          />
        </Card>
      )}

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
            <View style={styles.memberActions}>
              <StatusChip label="Active" tone="success" />
              {household.myRole === 'ADMIN' && member.role !== 'ADMIN' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${member.name}`}
                  disabled={removingId === member.id}
                  onPress={() => confirmRemoveMember(member.id, member.name)}
                  style={styles.removePill}>
                  <Text style={styles.removePillText}>
                    {removingId === member.id ? '...' : 'Remove'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Notifications</Text>
          {unreadCount > 0 && <StatusChip label={`${unreadCount} new`} tone="warning" />}
        </View>
        {notifications.map((notif) => (
          <View key={notif.id} style={[styles.memberRow, { borderColor: colors.border }]}>
            {!notif.readAt && <View style={styles.unreadDot} />}
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]}>{notif.title}</Text>
              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {notif.body}
              </Text>
            </View>
            {!notif.readAt && (
              <TextButton label="Read" onPress={() => void markRead(notif.id)} />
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
        <SecondaryButton
          label={leaving ? 'Leaving...' : 'Leave Household'}
          disabled={leaving}
          onPress={confirmLeave}
        />
        {Boolean(actionError) && (
          <Text style={[typography.supporting, { color: colors.error }]}>{actionError}</Text>
        )}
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
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  removePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#FEECE9',
    borderWidth: 1,
    borderColor: '#F5C2B8',
  },
  removePillText: {
    color: '#B42318',
    fontSize: 12,
    fontWeight: '700',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: palette.yellow,
  },
});
