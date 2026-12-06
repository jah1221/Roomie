import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppScreen,
  Card,
  DashboardSkeleton,
  EmptyState,
  ExpandableCalendarStrip,
  PrimaryButton,
  StatusChip,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { NotificationBellButton } from '@/features/notifications/notification-bell-button';
import { shareInviteCode } from '@/features/pwa/share-invite';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const AVATAR_SWATCHES = [palette.mint, palette.lavender, palette.peach, palette.yellow] as const;

type UnitFilter = 'ALL' | 'ACTIVE' | 'NEEDS_PLAN';

const webPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.08), inset 0 2px 3px rgba(255, 255, 255, 0.92)',
      } as object)
    : undefined;

const webYellowPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 16px rgba(221, 176, 47, 0.30), inset 0 2px 3px rgba(255, 255, 255, 0.5)',
      } as object)
    : undefined;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'R'
  );
}

function buildCurrentWeekDays() {
  const today = new Date();
  const day = today.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(today);
  monday.setDate(today.getDate() + diffToMonday);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

  return labels.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const isToday =
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear();
    return {
      key: `${label}-${d.getDate()}`,
      label,
      dateNum: d.getDate(),
      isToday,
    };
  });
}

export default function OwnerUnitsScreen() {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const { state: authState } = useAuth();
  const { managedUnits, evidences, hydrated, loading, refreshWorkspace, selectHousehold } = useRoomieWorkspace();
  const [openingUnitId, setOpeningUnitId] = useState<string | null>(null);
  const [copiedUnitId, setCopiedUnitId] = useState<string | null>(null);
  const [openError, setOpenError] = useState('');
  const [filter, setFilter] = useState<UnitFilter>('ALL');

  useFocusEffect(
    useCallback(() => {
      void refreshWorkspace();
    }, [refreshWorkspace]),
  );

  if ((!hydrated || loading) && managedUnits.length === 0) {
    return (
      <AppScreen tabbed wide>
        <DashboardSkeleton cards={2} />
      </AppScreen>
    );
  }

  const displayName = authState.user?.displayName ?? 'Homeowner';
  const totalTenants = managedUnits.reduce((sum, u) => sum + u.activeMembersCount, 0);

  const filteredUnits = managedUnits.filter((unit) => {
    if (filter === 'ACTIVE') return unit.planStatus === 'ACTIVE';
    if (filter === 'NEEDS_PLAN') return unit.planStatus !== 'ACTIVE';
    return true;
  });

  const handleOpenUnit = async (unitId: string, adminLivesInside: boolean) => {
    setOpeningUnitId(unitId);
    setOpenError('');
    try {
      await selectHousehold(unitId);
      if (adminLivesInside) {
        router.push('/(dorm)/home');
      } else {
        router.push('/unit-monitor');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Please check your connection and try again.';
      setOpenError(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Could not open unit', msg);
      }
    } finally {
      setOpeningUnitId(null);
    }
  };

  const handleShareCode = async (unitId: string, unitName: string, inviteCode: string) => {
    const outcome = await shareInviteCode(unitName, inviteCode);
    if (outcome === 'copied') {
      setCopiedUnitId(unitId);
      setTimeout(() => setCopiedUnitId((cur) => (cur === unitId ? null : cur)), 2000);
    }
  };

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      {/* Greeting Top Bar */}
      <View style={styles.greetingBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Account Settings"
          onPress={() => router.push('/account-settings')}
          style={({ pressed }) => [styles.greetingLeft, pressed && { opacity: 0.78 }]}>
          <UserAvatar
            displayName={displayName}
            avatarId={authState.user?.avatarId}
            avatarBg={authState.user?.avatarBg}
            photoUrl={authState.user?.photoUrl}
          />
          <View style={styles.flex}>
            <Text style={[typography.label, { color: colors.text }]} numberOfLines={1}>
              Hello {displayName}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
              Welcome Back • {managedUnits.length} unit{managedUnits.length === 1 ? '' : 's'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.topIconRow}>
          <NotificationBellButton />
        </View>
      </View>

      {Boolean(openError) && (
        <Text style={[typography.supporting, { color: colors.error }]}>{openError}</Text>
      )}

      {/* Hero Expandable Calendar Card */}
      <Card
        variant="highlight"
        style={[
          styles.heroCard,
          { backgroundColor: colors.surfaceHighlight, borderColor: colors.clayBorder },
        ]}>
        <View style={styles.heroHeader}>
          <View style={styles.heroTitleRow}>
            <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
              Check your{' '}
            </Text>
            <View style={styles.highlightWrap}>
              <View style={[styles.highlightBar, { backgroundColor: colors.highlightUnderline }]} />
              <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
                units
              </Text>
            </View>
            <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
              {' '}today
            </Text>
          </View>
          <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
            {totalTenants} active member{totalTenants === 1 ? '' : 's'} • {evidences.length} photo{' '}
            proof{evidences.length === 1 ? '' : 's'}
          </Text>
        </View>

        <ExpandableCalendarStrip />
      </Card>

      {/* Filter Pills Row */}
      <View style={styles.filterRow}>
        {(
          [
            {
              key: 'ALL',
              label: `All (${managedUnits.length})`,
              icon: { ios: 'building.2.fill', android: 'apartment', web: 'apartment' },
            },
            {
              key: 'ACTIVE',
              label: 'Active',
              icon: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
            },
            {
              key: 'NEEDS_PLAN',
              label: 'Needs Plan',
              icon: { ios: 'calendar.badge.plus', android: 'event', web: 'event' },
            },
          ] as const
        ).map((item) => {
          const active = filter === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              onPress={() => setFilter(item.key)}
              style={[
                styles.filterPill,
                active
                  ? [
                      styles.filterPillActive,
                      { backgroundColor: colors.primary, borderColor: colors.primaryPressed },
                      !isDark && webYellowPillShadow,
                    ]
                  : [
                      { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
                      !isDark && webPillShadow,
                    ],
              ]}>
              <SymbolView
                name={item.icon}
                tintColor={active ? palette.charcoal : colors.textSecondary}
                size={14}
              />
              <Text
                numberOfLines={1}
                style={[
                  typography.caption,
                  { color: active ? palette.charcoal : colors.text, fontWeight: '700' },
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Unit Cards */}
      {filteredUnits.length === 0 ? (
        <EmptyState
          title={managedUnits.length === 0 ? 'No dorm units yet' : 'No units match this filter'}
          description={
            managedUnits.length === 0
              ? 'Create your first dorm unit, pick shared cleaning chores, and invite your tenants.'
              : 'Try switching to All Units above.'
          }
          action={
            managedUnits.length === 0
              ? { label: '+ Create Dorm Unit', onPress: () => router.push('/household/create') }
              : undefined
          }
        />
      ) : (
        filteredUnits.map((unit, idx) => {
          const pct =
            unit.totalAssignments > 0
              ? Math.round((unit.completedAssignments / unit.totalAssignments) * 100)
              : 0;
          const isOpening = openingUnitId === unit.id;

          return (
            <Card key={unit.id} style={[styles.unitCard, { backgroundColor: colors.card }]}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                  {unit.monthlyCheckDue && (
                    <StatusChip label="30-Day Check-In" tone="warning" />
                  )}
                </View>
                <Text style={[typography.caption, styles.tabular, { color: colors.textSecondary }]}>
                  {pct}% done
                </Text>
              </View>

              <View style={styles.unitTitleBlock}>
                <Text style={[typography.heading, styles.unitTitle, { color: colors.text }]}>
                  {unit.name}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
                  {unit.completedAssignments}/{unit.totalAssignments} chores done this week
                </Text>
              </View>

              <View style={styles.metaPillRow}>
                <View style={[styles.metaPill, { backgroundColor: colors.surfaceSubtle }]}>
                  <SymbolView
                    name={{ ios: 'checklist', android: 'checklist', web: 'checklist' }}
                    tintColor={colors.textSecondary}
                    size={13}
                  />
                  <Text style={[typography.caption, { color: colors.text }]}>
                    {unit.choresCount} shared chores
                  </Text>
                </View>

                {Boolean(unit.inviteCode) && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Copy invite code ${unit.inviteCode}`}
                    onPress={() => void handleShareCode(unit.id, unit.name, unit.inviteCode)}
                    style={({ pressed }) => [
                      styles.metaPill,
                      { backgroundColor: colors.surfaceSubtle },
                      copiedUnitId === unit.id && {
                        backgroundColor: isDark ? '#1D3326' : '#DCFCE7',
                      },
                      pressed && styles.pressed,
                    ]}>
                    <SymbolView
                      name={
                        copiedUnitId === unit.id
                          ? { ios: 'checkmark', android: 'check', web: 'check' }
                          : { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }
                      }
                      tintColor={
                        copiedUnitId === unit.id
                          ? isDark
                            ? '#86EFAC'
                            : '#15803D'
                          : colors.warningText
                      }
                      size={13}
                    />
                    <Text
                      selectable
                      style={[
                        typography.caption,
                        {
                          color:
                            copiedUnitId === unit.id
                              ? isDark
                                ? '#86EFAC'
                                : '#15803D'
                              : colors.warningText,
                        },
                      ]}>
                      {copiedUnitId === unit.id ? 'Copied!' : `Code: ${unit.inviteCode}`}
                    </Text>
                  </Pressable>
                )}
              </View>

              {/* Signature Golden Action Bar with Member Bubbles + Circular Arrow CTA */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Monitor ${unit.name}`}
                disabled={isOpening}
                onPress={() => void handleOpenUnit(unit.id, unit.adminParticipatesInChores)}
                style={({ pressed }) => [
                  styles.goldenBar,
                  { backgroundColor: colors.primary },
                  !isDark && webYellowPillShadow,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.memberCluster}>
                  <View style={styles.avatarStack}>
                    {Array.from({ length: Math.min(3, Math.max(1, unit.activeMembersCount)) }).map(
                      (_, avatarIdx) => (
                        <View
                          key={avatarIdx}
                          style={[
                            styles.miniAvatar,
                            {
                              backgroundColor:
                                AVATAR_SWATCHES[(idx + avatarIdx) % AVATAR_SWATCHES.length],
                              marginLeft: avatarIdx === 0 ? 0 : -10,
                            },
                          ]}>
                          <SymbolView
                            name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                            tintColor={palette.charcoal}
                            size={12}
                          />
                        </View>
                      ),
                    )}
                  </View>
                  <View style={styles.countBubble}>
                    <Text style={[typography.caption, styles.tabular, { color: palette.charcoal }]}>
                      {unit.activeMembersCount}/10
                    </Text>
                  </View>
                  <Text style={[typography.supporting, styles.monitorLabel]}>
                    {isOpening ? 'Opening...' : 'Monitor Unit'}
                  </Text>
                </View>

                <View style={styles.arrowCircle}>
                  {isOpening ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.arrowText}>↗</Text>
                  )}
                </View>
              </Pressable>
            </Card>
          );
        })
      )}

      {managedUnits.length > 0 && (
        <PrimaryButton
          label="+ Add Dorm Unit"
          onPress={() => router.push('/household/create')}
        />
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl, paddingTop: spacing.xs },
  greetingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 4,
  },
  greetingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.yellow,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  circleIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E11D48',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  heroCard: {
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    backgroundColor: '#FFFDF5',
    borderColor: '#F6E8BE',
  },
  heroHeader: {
    gap: 4,
  },
  heroTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  highlightWrap: {
    position: 'relative',
    justifyContent: 'flex-end',
  },
  highlightBar: {
    position: 'absolute',
    left: -3,
    right: -3,
    bottom: 2,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: '#FBE08A',
  },
  heroTitle: {
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  filterScroll: {
    flexGrow: 0,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: radii.pill,
    gap: 4,
  },
  dayPillIdle: {
    backgroundColor: '#F3EFE6',
  },
  dayPillActive: {
    backgroundColor: palette.yellow,
  },
  dateCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleActive: {
    backgroundColor: '#FFFFFF',
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  filterPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  filterPillIdle: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EFEAE0',
  },
  filterPillActive: {
    backgroundColor: palette.yellow,
    borderColor: '#E8B830',
  },
  addPill: {
    backgroundColor: '#FDF4DC',
    borderColor: '#F5E4B6',
  },
  unitCard: {
    gap: spacing.md + 4,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    backgroundColor: '#FFFEFA',
  },
  unitTitleBlock: {
    gap: 2,
  },
  unitTitle: {
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.3,
  },
  metaPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F6F2E9',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  goldenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.yellow,
    borderRadius: radii.pill,
    paddingLeft: spacing.md,
    paddingRight: 6,
    paddingVertical: 6,
    marginTop: spacing.xs,
  },
  memberCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBubble: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  monitorLabel: {
    color: palette.charcoal,
    fontWeight: '700',
  },
  arrowCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
