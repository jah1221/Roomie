import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
  TextButton,
} from '@/components/ui';
import { selectLocalPhoto } from '@/features/auth/local-photo-picker';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function DormHomeScreen() {
  const { colors } = useRoomieTheme();
  const {
    household,
    markAssignmentDone,
    deferAssignmentToNextWeek,
    requestReassignment,
  } = useRoomieWorkspace();
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState('');

  if (!household) return null;

  const memberName = (memberId: string) =>
    household.members.find((m) => m.id === memberId)?.name ?? 'Roommate';

  const otherParticipating = household.members.filter(
    (m) => m.status === 'ACTIVE' && m.participatesInChores && m.id !== household.myMemberId,
  );

  const totalCount = household.assignments.length;
  const completedCount = household.assignments.filter((a) => a.status === 'COMPLETED').length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleMarkDone = async (assignmentId: string, attachPhoto: boolean) => {
    setStatusNotice('');
    if (!attachPhoto) {
      markAssignmentDone(assignmentId, null);
      return;
    }
    setPhotoBusyId(assignmentId);
    try {
      const picked = await selectLocalPhoto();
      if (picked.status === 'selected') {
        markAssignmentDone(assignmentId, picked.uri);
      } else if (picked.status === 'error') {
        setStatusNotice(picked.message);
      }
    } finally {
      setPhotoBusyId(null);
    }
  };

  return (
    <AppScreen tabbed contentContainerStyle={styles.container}>
      <AppHeader
        title={household.name}
        onBack={household.myRole === 'ADMIN' ? () => router.replace('/(owner)/units') : undefined}
        backLabel="All Units"
        subtitle={
          household.myRole === 'ADMIN'
            ? household.adminParticipatesInChores
              ? 'Homeowner • Living Inside (Shares Chores)'
              : 'Homeowner • Manage Only'
            : 'Student Renter'
        }
      />

      <Card style={styles.progressCard}>
        <View style={styles.rowBetween}>
          <Text style={[typography.label, { color: colors.text }]}>This week&apos;s progress</Text>
          <Text style={[typography.label, { color: colors.text }]}>
            {completedCount} / {totalCount} done
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: colors.disabled }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.max(progressPct, completedCount > 0 ? 10 : 0)}%` },
            ]}
          />
        </View>
        {household.planStatus === 'PENDING_APPROVAL' && (
          <View style={styles.pendingRow}>
            <Text style={[typography.supporting, styles.flex, { color: colors.textSecondary }]}>
              Waiting for unanimous roommate approval.
            </Text>
            <TextButton
              label="Review Plan"
              onPress={() => router.push('/(dorm)/fairness')}
            />
          </View>
        )}
      </Card>

      {Boolean(statusNotice) && (
        <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>
          {statusNotice}
        </Text>
      )}

      <View style={styles.sectionHeader}>
        <Text style={[typography.heading, { color: colors.text }]}>Shared Cleaning</Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          {totalCount - completedCount} remaining
        </Text>
      </View>

      {household.assignments.length === 0 ? (
        <EmptyState
          title="No chores scheduled yet"
          description="Add shared daily or weekly cleaning chores in the Chores tab."
        />
      ) : (
        household.assignments.map((assignment) => {
          const isCompleted = assignment.status === 'COMPLETED';
          const fallbackRoommate = otherParticipating[0];
          return (
            <Card key={assignment.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
                  {assignment.choreTitle}
                </Text>
                <StatusChip
                  label={
                    isCompleted
                      ? 'Done'
                      : assignment.recurrence === 'DAILY'
                        ? 'Daily'
                        : 'Weekly'
                  }
                  tone={isCompleted ? 'success' : 'info'}
                />
              </View>

              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {memberName(assignment.assignedMemberId)} • {assignment.dueLabel} •{' '}
                {assignment.points} pt{assignment.points > 1 ? 's' : ''}
              </Text>

              {assignment.proofPhotoUri && (
                <View style={styles.proofWrap}>
                  <Image
                    source={{ uri: assignment.proofPhotoUri }}
                    style={styles.proofImage}
                    contentFit="cover"
                    accessibilityLabel={`Photo proof for ${assignment.choreTitle}`}
                  />
                </View>
              )}

              {!isCompleted && (
                <View style={styles.actions}>
                  <View style={styles.primaryRow}>
                    <PrimaryButton
                      label="Mark as Done"
                      style={styles.flex}
                      onPress={() => void handleMarkDone(assignment.id, false)}
                    />
                    <SecondaryButton
                      label="+ Photo"
                      loading={photoBusyId === assignment.id}
                      loadingLabel="..."
                      onPress={() => void handleMarkDone(assignment.id, true)}
                    />
                  </View>
                  <View style={styles.secondaryRow}>
                    {fallbackRoommate && (
                      <TextButton
                        label={`Reassign → ${fallbackRoommate.name.split(' ')[0]}`}
                        onPress={() =>
                          requestReassignment(
                            assignment.id,
                            fallbackRoommate.id,
                            'Schedule conflict / exam week',
                          )
                        }
                      />
                    )}
                    <TextButton
                      label="Defer Next Week"
                      onPress={() => deferAssignmentToNextWeek(assignment.id)}
                    />
                  </View>
                </View>
              )}
            </Card>
          );
        })
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  progressCard: { gap: spacing.sm, paddingVertical: spacing.lg },
  progressTrack: { height: 10, borderRadius: radii.pill, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.pill, backgroundColor: palette.yellow },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  card: { gap: spacing.sm, padding: spacing.xl },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  actions: { gap: spacing.xs, paddingTop: spacing.xs },
  primaryRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  secondaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  proofWrap: { paddingTop: spacing.xs },
  proofImage: { width: '100%', height: 160, borderRadius: radii.control },
});
