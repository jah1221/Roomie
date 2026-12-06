import { useState } from 'react';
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
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  if (!household) return null;

  const participating = household.members.filter(
    (m) => m.status === 'ACTIVE' && m.participatesInChores,
  );
  const myMember = household.members.find((m) => m.id === household.myMemberId);
  const iParticipate = Boolean(myMember?.participatesInChores);
  const maxPoints = Math.max(1, ...participating.map((m) => m.fourWeekCompletedPoints));
  const iHaveApproved = household.approvedMemberIds.includes(household.myMemberId);
  const memberName = (id: string) =>
    household.members.find((m) => m.id === id)?.name ?? 'Roommate';

  const runAction = async (key: string, fn: () => Promise<void>, successMsg?: string) => {
    setBusyAction(key);
    setNotice('');
    try {
      await fn();
      if (successMsg) setNotice(successMsg);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Action failed. Please try again.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Fairness & Plan"
        highlightWord="Fairness"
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

        {household.planStatus === 'NONE' &&
          (household.myRole === 'ADMIN' ? (
            <PrimaryButton
              label="Generate Weekly Plan"
              loading={busyAction === 'generate'}
              loadingLabel="Generating..."
              onPress={() => void runAction('generate', generateWeeklyPlan, 'Weekly plan generated!')}
            />
          ) : (
            <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
              Waiting for your homeowner to generate this week&apos;s chore plan. Make sure your class schedule is uploaded!
            </Text>
          ))}

        {household.planStatus === 'PENDING_APPROVAL' && (
          <View style={styles.actions}>
            {iParticipate && !iHaveApproved && (
              <PrimaryButton
                label="Approve Weekly Plan"
                loading={busyAction === 'approve'}
                loadingLabel="Approving..."
                onPress={() => void runAction('approve', approveWeeklyPlan, 'Your approval was recorded!')}
              />
            )}
            <SecondaryButton
              label="Send Reminder"
              loading={busyAction === 'remind'}
              loadingLabel="Sending..."
              onPress={() => void runAction('remind', sendPlanReminder, 'Reminder sent to pending roommates.')}
            />
          </View>
        )}
        {Boolean(notice) && (
          <Text style={[typography.supporting, { color: colors.text }]}>{notice}</Text>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>
          4-Week Rolling Balance
        </Text>
        <View
          style={[
            styles.pointsGuideBox,
            { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
          ]}>
          <Text style={[typography.caption, { color: colors.textSecondary, lineHeight: 18 }]}>
            Points track completed cleaning effort over the past 4 weeks — not a competition. Roomie
            uses this balance to assign lighter chores next week to whoever did heavier work.
          </Text>
          <View style={styles.weightPillRow}>
            <View
              style={[
                styles.weightPill,
                { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
              ]}>
              <Text style={[typography.caption, styles.weightPillText, { color: colors.text }]}>
                Light • 1 pt
              </Text>
            </View>
            <View
              style={[
                styles.weightPill,
                { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
              ]}>
              <Text style={[typography.caption, styles.weightPillText, { color: colors.text }]}>
                Medium • 2 pts
              </Text>
            </View>
            <View
              style={[
                styles.weightPill,
                { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
              ]}>
              <Text
                style={[typography.caption, styles.weightPillHeavyText, { color: colors.dangerText }]}>
                Heavy • 3 pts
              </Text>
            </View>
          </View>
        </View>
        {participating.map((member, idx) => {
          const widthPct =
            member.fourWeekCompletedPoints > 0
              ? Math.max(10, Math.round((member.fourWeekCompletedPoints / maxPoints) * 100))
              : 0;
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
                {widthPct > 0 && (
                  <View
                    style={[
                      styles.barFill,
                      { width: `${widthPct}%`, backgroundColor: palette.yellow },
                    ]}
                  />
                )}
              </View>
            </View>
          );
        })}
      </Card>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Reassignment Requests</Text>
          {household.reassignmentRequests.filter((r) => r.status === 'PENDING').length > 0 ? (
            <StatusChip
              label={`${household.reassignmentRequests.filter((r) => r.status === 'PENDING').length} pending`}
              tone="warning"
            />
          ) : (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {household.reassignmentRequests.length}
            </Text>
          )}
        </View>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          A reassigned chore must be approved by the receiving roommate before it moves to them.
        </Text>

        {household.reassignmentRequests.length === 0 ? (
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            No pending requests right now.
          </Text>
        ) : (
          household.reassignmentRequests.map((req) => {
            const isDeferral = req.type === 'DEFER_NEXT_WEEK';
            const canRespond =
              req.status === 'PENDING' &&
              (isDeferral
                ? req.fromMemberId !== household.myMemberId && iParticipate
                : req.toMemberId === household.myMemberId);
            return (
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
                  {isDeferral
                    ? `${memberName(req.fromMemberId)} → Move to ${req.proposedDueDate ?? 'later'} • ${req.reason}`
                    : `${memberName(req.fromMemberId)} → ${memberName(req.toMemberId)} • ${req.reason}`}
                </Text>
                {canRespond && (
                  <View style={styles.buttonPair}>
                    <PrimaryButton
                      label={isDeferral ? 'Approve Move' : 'Approve & Take'}
                      size="sm"
                      style={styles.flex}
                      loading={busyAction === `approve-${req.id}`}
                      onPress={() =>
                        void runAction(`approve-${req.id}`, () =>
                          respondReassignment(req.id, 'APPROVED'),
                        )
                      }
                    />
                    <SecondaryButton
                      label="Decline"
                      size="sm"
                      loading={busyAction === `reject-${req.id}`}
                      onPress={() =>
                        void runAction(`reject-${req.id}`, () =>
                          respondReassignment(req.id, 'REJECTED'),
                        )
                      }
                    />
                  </View>
                )}
                {req.status === 'PENDING' && !canRespond && (
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    Waiting for {isDeferral ? 'a roommate' : req.toMemberId ? memberName(req.toMemberId) : 'roommate'} to respond.
                  </Text>
                )}
              </View>
            );
          })
        )}
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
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
  pointsGuideBox: {
    backgroundColor: '#FFF9E8',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F3E3B3',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  weightPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  weightPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE4D2',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  weightPillText: {
    color: '#5C4A26',
    fontWeight: '600',
  },
  weightPillHeavy: {
    backgroundColor: '#FFEDD5',
    borderColor: '#FBD3A7',
  },
  weightPillHeavyText: {
    color: '#9A3412',
    fontWeight: '700',
  },
  barRow: { gap: spacing.xs },
  barTrack: { height: 10, borderRadius: radii.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radii.pill },
  reqRow: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1 },
  buttonPair: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
});
