import { router } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';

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
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function OwnerUnitsScreen() {
  const { colors } = useRoomieTheme();
  const { state: authState } = useAuth();
  const { managedUnits, evidences, loading, refreshWorkspace, selectHousehold } =
    useRoomieWorkspace();

  const totalTenants = managedUnits.reduce((sum, u) => sum + u.activeMembersCount, 0);
  const totalPending = managedUnits.reduce((sum, u) => sum + u.pendingRequestsCount, 0);

  const handleOpenUnit = async (unitId: string) => {
    await selectHousehold(unitId);
    router.push('/(dorm)/home');
  };

  const handleShareCode = async (unitName: string, inviteCode: string) => {
    try {
      await Share.share({
        message: `Join "${unitName}" on Roomie using invite code: ${inviteCode}`,
      });
    } catch {
      // Dismissed share sheet
    }
  };

  return (
    <AppScreen tabbed contentContainerStyle={styles.container}>
      <AppHeader
        title={`Welcome, ${authState.user?.displayName ?? 'Homeowner'}`}
        subtitle="Monitor cleanliness progress, tenant requests, and photo proofs across all your dorm units."
      />

      <Card style={[styles.card, styles.summaryCard]}>
        <View style={styles.statsRow}>
          <View style={styles.statCell}>
            <Text style={[typography.title, { color: colors.text }]}>{managedUnits.length}</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Dorm Units</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[typography.title, { color: colors.text }]}>{totalTenants}</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Members</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[typography.title, { color: colors.text }]}>{evidences.length}</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>Evidences</Text>
          </View>
        </View>

        {totalPending > 0 && (
          <StatusChip
            label={`${totalPending} pending join request${totalPending > 1 ? 's' : ''}`}
            tone="warning"
          />
        )}

        <View style={styles.actionRow}>
          <PrimaryButton
            label="+ Add Dorm Unit"
            style={styles.flex}
            onPress={() => router.push('/household/create')}
          />
          <SecondaryButton
            label="Refresh"
            loading={loading}
            loadingLabel="..."
            onPress={() => void refreshWorkspace()}
          />
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={[typography.heading, { color: colors.text }]}>Your Households</Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          {managedUnits.length} active
        </Text>
      </View>

      {managedUnits.length === 0 ? (
        <EmptyState
          title="No dorm units yet"
          description="Create your first dorm unit, pick shared cleaning chores, and invite your tenants."
        />
      ) : (
        managedUnits.map((unit) => {
          const pct =
            unit.totalAssignments > 0
              ? Math.round((unit.completedAssignments / unit.totalAssignments) * 100)
              : 0;
          return (
            <Card key={unit.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
                  {unit.name}
                </Text>
                <StatusChip
                  label={
                    unit.planStatus === 'ACTIVE'
                      ? 'Active Plan'
                      : unit.planStatus === 'PENDING_APPROVAL'
                        ? 'Pending Approval'
                        : 'No Plan Yet'
                  }
                  tone={
                    unit.planStatus === 'ACTIVE'
                      ? 'success'
                      : unit.planStatus === 'PENDING_APPROVAL'
                        ? 'warning'
                        : 'neutral'
                  }
                />
              </View>

              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {unit.activeMembersCount}/10 members • {unit.choresCount} shared chores • Invite:{' '}
                {unit.inviteCode || '—'}
              </Text>

              {unit.pendingRequestsCount > 0 && (
                <StatusChip
                  label={`${unit.pendingRequestsCount} tenant request${unit.pendingRequestsCount > 1 ? 's' : ''} waiting`}
                  tone="warning"
                />
              )}

              <View style={styles.progressWrap}>
                <View style={styles.rowBetween}>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    Weekly cleaning progress
                  </Text>
                  <Text style={[typography.caption, { color: colors.text }]}>
                    {unit.completedAssignments}/{unit.totalAssignments} done ({pct}%)
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.disabled }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${Math.max(pct, unit.completedAssignments > 0 ? 10 : 0)}%` },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.actionRow}>
                <PrimaryButton
                  label="Monitor & Manage"
                  style={styles.flex}
                  onPress={() => void handleOpenUnit(unit.id)}
                />
                {Boolean(unit.inviteCode) && (
                  <SecondaryButton
                    label="Share Code"
                    onPress={() => void handleShareCode(unit.name, unit.inviteCode)}
                  />
                )}
              </View>

              <TextButton
                label="View Photo Evidences"
                onPress={() => router.push('/(owner)/evidences')}
              />
            </Card>
          );
        })
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl },
  summaryCard: { backgroundColor: '#FFF9E6', borderColor: palette.yellow },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: spacing.xs },
  statCell: { alignItems: 'center', gap: 2 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  progressWrap: { gap: spacing.xs },
  barTrack: { height: 10, borderRadius: radii.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radii.pill, backgroundColor: palette.yellow },
  actionRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
});
