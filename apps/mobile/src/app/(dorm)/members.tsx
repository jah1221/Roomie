import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  ConfirmModal,
  PrimaryButton,
  SegmentedPills,
  StatusChip,
  TextButton,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ChangeEmailCard } from '@/features/auth/change-email-card';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { shareInviteCode } from '@/features/pwa/share-invite';
import {
  radii,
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

export default function DormMembersScreen() {
  const { colors } = useRoomieTheme();
  const { preference, setPreference } = useThemePreference();
  const { logout } = useAuth();
  const {
    household,
    toggleAdminParticipation,
    leaveHousehold,
    removeMember,
  } = useRoomieWorkspace();

  const [copied, setCopied] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: 'leave' }
    | { kind: 'remove'; memberId: string; name: string }
    | null
  >(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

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
    setPendingConfirm({ kind: 'remove', memberId, name });
    setConfirmOpen(true);
  };

  const confirmLeave = () => {
    setPendingConfirm({ kind: 'leave' });
    setConfirmOpen(true);
  };

  const handleModalConfirm = async () => {
    if (!pendingConfirm || leaving || removingId) return;
    if (pendingConfirm.kind === 'leave') {
      setLeaving(true);
      setActionError('');
      try {
        await leaveHousehold();
        setConfirmOpen(false);
        router.replace('/household');
      } catch (err) {
        setConfirmOpen(false);
        setActionError(err instanceof Error ? err.message : 'Could not leave household.');
      } finally {
        setLeaving(false);
      }
      return;
    }

    const { memberId } = pendingConfirm;
    setRemovingId(memberId);
    setActionError('');
    try {
      await removeMember(memberId);
      setConfirmOpen(false);
    } catch (err) {
      setConfirmOpen(false);
      setActionError(err instanceof Error ? err.message : 'Could not remove tenant.');
    } finally {
      setRemovingId(null);
    }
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
                  hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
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

      <ChangeEmailCard />

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Appearance</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Choose your preferred Roomie theme.
        </Text>
        <SegmentedPills
          options={APPEARANCE_OPTIONS}
          value={preference}
          onChange={setPreference}
        />
      </Card>

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Account &amp; Departure</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Leaving notifies your roommates and the homeowner automatically — no admin approval is
          required.
        </Text>
        <PrimaryButton
          label="Account Settings"
          onPress={() => router.push('/account-settings')}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: leaving, busy: leaving }}
          disabled={leaving}
          onPress={confirmLeave}
          style={({ pressed }) => [
            styles.dangerButton,
            { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
            Platform.OS === 'web' && styles.dangerButtonWeb,
            leaving && { opacity: 0.6 },
            pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
          ]}>
          <Text style={[typography.label, styles.dangerButtonText, { color: colors.dangerText }]}>
            {leaving ? 'Leaving...' : 'Leave Household'}
          </Text>
        </Pressable>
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

      <ConfirmModal
        visible={confirmOpen && Boolean(pendingConfirm)}
        tone="destructive"
        title={pendingConfirm?.kind === 'remove' ? 'Remove Tenant?' : 'Leave Household?'}
        message={
          pendingConfirm?.kind === 'remove'
            ? `Remove ${pendingConfirm.name} from ${household.name}? Their unfinished chores will be marked unresolved for reassignment.`
            : 'Your roommates and the homeowner will be notified immediately. No admin approval is required, and your completed chore history is preserved.'
        }
        confirmLabel={pendingConfirm?.kind === 'remove' ? 'Remove' : 'Leave Now'}
        loading={leaving || Boolean(removingId)}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleModalConfirm()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl },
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
  dangerButton: {
    minHeight: 50,
    borderRadius: radii.pill,
    backgroundColor: '#FEECE9',
    borderWidth: 1.5,
    borderColor: '#F5C2B8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    shadowColor: '#B42318',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  dangerButtonWeb: {
    boxShadow:
      '0px 4px 12px rgba(180, 35, 24, 0.10), inset 0px 2px 3px rgba(255, 255, 255, 0.85), inset 0px -2px 4px rgba(180, 35, 24, 0.08)',
  } as object,
  dangerButtonText: {
    color: '#B42318',
    fontWeight: '700',
  },
});
