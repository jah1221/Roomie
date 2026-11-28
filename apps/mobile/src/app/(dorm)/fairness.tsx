import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/ui';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const AVATAR_SWATCHES = [palette.mint, palette.lavender, palette.peach, palette.yellow] as const;

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function DormFairnessScreen() {
  const { colors } = useRoomieTheme();
  const { household, generateWeeklyPlan, approveWeeklyPlan, sendPlanReminder, respondReassignment } =
    useRoomieWorkspace();

  if (!household) return null;

  const participating = household.members.filter(
    (m) => m.status === 'ACTIVE' && m.participatesInChores,
  );
  const maxPoints = Math.max(1, ...participating.map((m) => m.fourWeekCompletedPoints));
  const iHaveApproved = household.approvedMemberIds.includes(household.myMemberId);
  const memberName = (id: string) =>
    household.members.find((m) => m.id === id)?.name ?? 'Roommate';

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Fairness & Plan"
        subtitle="4-week rolling effort balance and unanimous schedule approval."
      />

      <Card
        variant={household.planStatus === 'PENDING_APPROVAL' ? 'highlight' : 'default'}
        style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
            Weekly Plan Approval
          </Text>
          <StatusChip
            label={
              household.planStatus === 'ACTIVE'
                ? 'Active'
                : `${household.approvedMemberIds.length}/${participating.length} Approved`
            }
            tone={household.planStatus === 'ACTIVE' ? 'success' : 'warning'}
          />
        </View>

        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Every participating roommate must confirm this week&apos;s plan before it activates.
          Silence never counts as consent.
        </Text>

        {household.planStatus === 'NONE' && (
          <PrimaryButton
            label="Generate Weekly Plan"
            onPress={() => void generateWeeklyPlan()}
          />
        )}

        {household.planStatus === 'PENDING_APPROVAL' && (
          <View style={styles.actions}>
            {!iHaveApproved && (
              <PrimaryButton label="Approve Weekly Plan" onPress={() => void approveWeeklyPlan()} />
            )}
            <SecondaryButton label="Send Reminder" onPress={() => void sendPlanReminder()} />
          </View>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>
          4-Week Rolling Balance
        </Text>
        {participating.map((member, idx) => {
          const widthPct = Math.round((member.fourWeekCompletedPoints / maxPoints) * 100);
          const approved = household.approvedMemberIds.includes(member.id);
          return (
            <View key={member.id} style={styles.barRow}>
              <View style={styles.rowBetween}>
                <View style={styles.memberIdentity}>
                  <View
                    style={[
                      styles.avatarBadge,
                      { backgroundColor: AVATAR_SWATCHES[idx % AVATAR_SWATCHES.length] },
                    ]}>
                    <Text style={[typography.caption, { color: palette.charcoal }]}>
                      {getInitials(member.name)}
                    </Text>
                  </View>
                  <Text style={[typography.label, { color: colors.text }]}>{member.name}</Text>
                </View>
                <View style={styles.memberIdentity}>
                  <StatusChip
                    label={approved ? 'Approved' : 'Pending'}
                    tone={approved ? 'success' : 'neutral'}
                  />
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    {member.fourWeekCompletedPoints} pts
                  </Text>
                </View>
              </View>
              <View style={[styles.barTrack, { backgroundColor: colors.disabled }]}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(12, widthPct)}%`, backgroundColor: palette.yellow },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </Card>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Reassignment Requests</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {household.reassignmentRequests.length}
          </Text>
        </View>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          A reassigned chore must be approved by the receiving roommate before it moves to them.
        </Text>

        {household.reassignmentRequests.length === 0 ? (
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            No pending requests right now.
          </Text>
        ) : (
          household.reassignmentRequests.map((req) => (
            <View key={req.id} style={[styles.reqRow, { borderColor: colors.border }]}>
              <View style={styles.rowBetween}>
                <Text style={[typography.label, styles.flex, { color: colors.text }]}>
                  {req.choreTitle}
                </Text>
                <StatusChip
                  label={req.status}
                  tone={
                    req.status === 'APPROVED'
                      ? 'success'
                      : req.status === 'REJECTED'
                        ? 'error'
                        : 'warning'
                  }
                />
              </View>
              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {memberName(req.fromMemberId)} → {memberName(req.toMemberId)} • {req.reason}
              </Text>
              {req.status === 'PENDING' && req.toMemberId === household.myMemberId && (
                <View style={styles.buttonPair}>
                  <PrimaryButton
                    label="Approve & Take"
                    size="sm"
                    style={styles.flex}
                    onPress={() => respondReassignment(req.id, 'APPROVED')}
                  />
                  <SecondaryButton
                    label="Decline"
                    size="sm"
                    onPress={() => respondReassignment(req.id, 'REJECTED')}
                  />
                </View>
              )}
              {req.status === 'PENDING' && req.toMemberId !== household.myMemberId && (
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  Waiting for {req.toMemberId ? memberName(req.toMemberId) : 'roommate'} to respond.
                </Text>
              )}
            </View>
          ))
        )}
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl },
  flex: { flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  memberIdentity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatarBadge: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: spacing.sm },
  barRow: { gap: spacing.xs },
  barTrack: { height: 10, borderRadius: radii.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radii.pill },
  reqRow: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1 },
  buttonPair: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
});
