import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  AppScreen,
  Card,
  EmptyState,
  PhotoLightboxModal,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
  TextButton,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { selectLocalPhoto, takeLocalPhoto } from '@/features/auth/local-photo-picker';
import {
  type ReassignCandidatesResult,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const REASSIGN_REASONS = [
  { value: 'Exam week', label: 'Exam Week' },
  { value: 'Class conflict', label: 'Class Conflict' },
  { value: 'Going home to family', label: 'Going Home' },
] as const;

type ChoreFilter = 'ALL' | 'PENDING' | 'COMPLETED';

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
  const day = today.getDay();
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

export default function DormHomeScreen() {
  const { colors } = useRoomieTheme();
  const { state: authState } = useAuth();
  const {
    household,
    loading,
    refreshWorkspace,
    markAssignmentDone,
    getReassignCandidates,
    deferAssignmentToDate,
    requestReassignment,
  } = useRoomieWorkspace();
  const [filter, setFilter] = useState<ChoreFilter>('ALL');
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState('');
  const [reassignOpenId, setReassignOpenId] = useState<string | null>(null);
  const [candidatesData, setCandidatesData] = useState<ReassignCandidatesResult | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>('Exam week');
  const [reassignBusy, setReassignBusy] = useState(false);
  const [lightbox, setLightbox] = useState<{ uri: string; title: string; subtitle: string } | null>(
    null,
  );

  const weekDays = useMemo(() => buildCurrentWeekDays(), []);

  if (!household) return null;

  const displayName = authState.user?.displayName ?? 'Roomie';
  const memberName = (memberId: string | null) =>
    memberId ? (household.members.find((m) => m.id === memberId)?.name ?? 'Roommate') : 'Unassigned';

  const totalCount = household.assignments.length;
  const completedCount = household.assignments.filter((a) => a.status === 'COMPLETED').length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredAssignments = household.assignments.filter((a) => {
    if (filter === 'PENDING') return a.status !== 'COMPLETED';
    if (filter === 'COMPLETED') return a.status === 'COMPLETED';
    return true;
  });

  const handleMarkDone = async (
    assignmentId: string,
    photoSource: 'none' | 'library' | 'camera',
  ) => {
    setStatusNotice('');
    if (photoSource === 'none') {
      try {
        await markAssignmentDone(assignmentId, null);
      } catch (err) {
        setStatusNotice(err instanceof Error ? err.message : 'Could not mark chore as done.');
      }
      return;
    }
    setPhotoBusyId(assignmentId);
    try {
      const picked =
        photoSource === 'camera'
          ? await takeLocalPhoto({ includeBase64: true, allowsEditing: false })
          : await selectLocalPhoto({ includeBase64: true, allowsEditing: false });
      if (picked.status === 'selected') {
        if (!picked.base64) {
          setStatusNotice('Could not read photo data. Please choose another image.');
          return;
        }
        await markAssignmentDone(assignmentId, {
          mimeType: picked.mimeType ?? 'image/jpeg',
          base64Data: picked.base64,
        });
      } else if (picked.status === 'error') {
        setStatusNotice(picked.message);
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Could not upload photo proof.');
    } finally {
      setPhotoBusyId(null);
    }
  };

  const promptPhotoProofSource = (assignmentId: string) => {
    if (Platform.OS === 'web') {
      void handleMarkDone(assignmentId, 'library');
      return;
    }
    Alert.alert('Attach Photo Proof', 'Take a new photo or choose one from your library.', [
      { text: 'Take Photo', onPress: () => void handleMarkDone(assignmentId, 'camera') },
      { text: 'Choose Photo', onPress: () => void handleMarkDone(assignmentId, 'library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openSmartReassign = async (assignmentId: string) => {
    if (reassignOpenId === assignmentId) {
      setReassignOpenId(null);
      setCandidatesData(null);
      return;
    }
    setReassignOpenId(assignmentId);
    setCandidatesData(null);
    setReassignBusy(true);
    setStatusNotice('');
    try {
      const result = await getReassignCandidates(assignmentId);
      setCandidatesData(result);
      setSelectedTargetId(result.recommendedMemberId ?? result.candidates[0]?.memberId ?? null);
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Could not check roommate schedules right now.',
      );
      setReassignOpenId(null);
    } finally {
      setReassignBusy(false);
    }
  };

  const submitReassign = async (assignmentId: string) => {
    if (!selectedTargetId) return;
    setReassignBusy(true);
    setStatusNotice('');
    try {
      await requestReassignment(assignmentId, selectedTargetId, selectedReason);
      setReassignOpenId(null);
      setCandidatesData(null);
      setStatusNotice('Reassignment request sent! It moves once your roommate approves.');
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Could not send reassignment request.');
    } finally {
      setReassignBusy(false);
    }
  };

  const submitHeavyDeferral = async (assignmentId: string, targetDate: string, label: string) => {
    setReassignBusy(true);
    setStatusNotice('');
    try {
      await deferAssignmentToDate(
        assignmentId,
        targetDate,
        `Everyone busy — flagged heavy chore to move to ${label}`,
      );
      setReassignOpenId(null);
      setCandidatesData(null);
      setStatusNotice(`Flagged heavy chore to move to ${label} (${targetDate}).`);
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Could not flag heavy chore.');
    } finally {
      setReassignBusy(false);
    }
  };

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      {/* Greeting Top Bar */}
      <View style={styles.greetingBar}>
        <View style={styles.greetingLeft}>
          {household.myRole === 'ADMIN' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to All Units"
              onPress={() => router.replace('/(owner)/units')}
              style={({ pressed }) => [styles.circleIconBtn, webPillShadow, pressed && styles.pressed]}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                tintColor={colors.text}
                size={18}
              />
            </Pressable>
          ) : (
            <View style={[styles.avatarCircle, webPillShadow]}>
              <Text style={[typography.label, { color: palette.charcoal }]}>
                {getInitials(displayName)}
              </Text>
            </View>
          )}
          <View style={styles.flex}>
            <Text style={[typography.label, { color: colors.text }]} numberOfLines={1}>
              Hello {displayName}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
              {household.name} •{' '}
              {household.myRole === 'ADMIN' ? 'Homeowner' : 'Student Renter'}
            </Text>
          </View>
        </View>

        <View style={styles.topIconRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh chores"
            onPress={() => void refreshWorkspace()}
            style={({ pressed }) => [
              styles.circleIconBtn,
              webPillShadow,
              pressed && styles.pressed,
            ]}>
            {loading ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <SymbolView
                name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                tintColor={colors.text}
                size={18}
              />
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Fairness & Approvals"
            onPress={() => router.push('/(dorm)/fairness')}
            style={({ pressed }) => [
              styles.circleIconBtn,
              webPillShadow,
              pressed && styles.pressed,
            ]}>
            <SymbolView
              name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
              tintColor={colors.text}
              size={18}
            />
            {household.planStatus === 'PENDING_APPROVAL' && <View style={styles.notifDot} />}
          </Pressable>
        </View>
      </View>

      {/* Hero Weekly Strip Card */}
      <Card variant="highlight" style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <View style={styles.flex}>
            <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
              Check your schedule today
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
              {completedCount} of {totalCount} shared chores done ({progressPct}%)
            </Text>
          </View>
        </View>

        <View style={styles.weekRow}>
          {weekDays.map((day) => (
            <View
              key={day.key}
              style={[
                styles.dayPill,
                day.isToday ? [styles.dayPillActive, webYellowPillShadow] : styles.dayPillIdle,
              ]}>
              <View style={styles.dateCircle}>
                <Text
                  style={[
                    typography.caption,
                    styles.tabular,
                    { color: colors.text, fontWeight: day.isToday ? '800' : '600' },
                  ]}>
                  {day.dateNum}
                </Text>
              </View>
              <Text
                style={[
                  styles.dayLabel,
                  { color: day.isToday ? palette.charcoal : colors.textSecondary },
                ]}>
                {day.label}
              </Text>
            </View>
          ))}
        </View>

        {household.planStatus === 'PENDING_APPROVAL' && (
          <View style={styles.pendingRow}>
            <Text style={[typography.caption, styles.flex, { color: '#8F6210', fontWeight: '600' }]}>
              Weekly plan waiting for unanimous roommate approval.
            </Text>
            <SecondaryButton
              label="Review"
              size="sm"
              onPress={() => router.push('/(dorm)/fairness')}
            />
          </View>
        )}
      </Card>

      {/* Horizontal Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {(
          [
            {
              key: 'ALL',
              label: `All Chores (${totalCount})`,
              icon: { ios: 'checklist', android: 'checklist', web: 'checklist' },
            },
            {
              key: 'PENDING',
              label: `Pending (${totalCount - completedCount})`,
              icon: { ios: 'clock.fill', android: 'schedule', web: 'schedule' },
            },
            {
              key: 'COMPLETED',
              label: `Completed (${completedCount})`,
              icon: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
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
                  ? [styles.filterPillActive, webYellowPillShadow]
                  : [styles.filterPillIdle, webPillShadow],
              ]}>
              <SymbolView
                name={item.icon}
                tintColor={active ? palette.charcoal : colors.textSecondary}
                size={15}
              />
              <Text
                style={[
                  typography.caption,
                  { color: active ? palette.charcoal : colors.text, fontWeight: '700' },
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {Boolean(statusNotice) && (
        <Card variant="subtle" style={styles.noticeCard}>
          <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.text }]}>
            {statusNotice}
          </Text>
        </Card>
      )}

      {filteredAssignments.length === 0 ? (
        <EmptyState
          title={
            household.assignments.length === 0
              ? 'No chores scheduled yet'
              : filter === 'COMPLETED'
                ? 'No completed chores yet'
                : 'All caught up!'
          }
          description={
            household.assignments.length === 0
              ? "Upload your class schedule in the Schedule tab so your homeowner can create this week's fair plan."
              : filter === 'COMPLETED'
                ? 'Chores you finish this week will appear here along with their proof photos.'
                : 'Every shared cleaning chore in this view is done.'
          }
        />
      ) : (
        filteredAssignments.map((assignment) => {
          const isCompleted = assignment.status === 'COMPLETED';
          const isUnresolved = assignment.status === 'UNRESOLVED';
          const isHeavy = assignment.points === 3;
          const isMyChore = assignment.assignedMemberId === household.myMemberId;
          const panelOpen = reassignOpenId === assignment.id;

          return (
            <Card
              key={assignment.id}
              style={[styles.card, isUnresolved && styles.conflictCard]}>
              <View style={styles.rowBetween}>
                <StatusChip
                  label={
                    isCompleted
                      ? 'Done'
                      : isUnresolved
                        ? 'Everyone Busy'
                        : assignment.recurrence === 'DAILY'
                          ? 'Daily'
                          : 'Weekly'
                  }
                  tone={isCompleted ? 'success' : isUnresolved ? 'warning' : 'info'}
                />
                <Text style={[typography.caption, styles.tabular, { color: colors.textSecondary }]}>
                  {assignment.points} pt{assignment.points > 1 ? 's' : ''}
                </Text>
              </View>

              <View style={styles.titleBlock}>
                <Text style={[typography.heading, styles.choreTitle, { color: colors.text }]}>
                  {assignment.choreTitle}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
                  {isUnresolved
                    ? assignment.conflictReason ?? `Everyone is busy on ${assignment.dueLabel}`
                    : `Assigned to ${memberName(assignment.assignedMemberId)}`}
                </Text>
              </View>

              <View style={styles.metaPillRow}>
                <View style={styles.metaPill}>
                  <SymbolView
                    name={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                    tintColor={colors.textSecondary}
                    size={13}
                  />
                  <Text style={[typography.caption, { color: colors.text }]}>
                    Due {assignment.dueLabel}
                  </Text>
                </View>
                {isHeavy && (
                  <View style={[styles.metaPill, { backgroundColor: '#FFEDD5' }]}>
                    <Text style={[typography.caption, { color: '#9A3412' }]}>Heavy Chore</Text>
                  </View>
                )}
              </View>

              {assignment.proofPhotoUri && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Zoom photo proof for ${assignment.choreTitle}`}
                  onPress={() =>
                    setLightbox({
                      uri: assignment.proofPhotoUri!,
                      title: assignment.choreTitle,
                      subtitle: `${memberName(assignment.assignedMemberId)} • ${assignment.dueLabel}`,
                    })
                  }
                  style={styles.proofWrap}>
                  <Image
                    source={{ uri: assignment.proofPhotoUri }}
                    style={styles.proofImage}
                    contentFit="cover"
                    accessibilityLabel={`Photo proof for ${assignment.choreTitle}`}
                  />
                  <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                    Tap photo to inspect full screen
                  </Text>
                </Pressable>
              )}

              {isUnresolved && isHeavy && (
                <View style={styles.primaryRow}>
                  <PrimaryButton
                    label="Move to Tomorrow"
                    size="sm"
                    style={styles.flex}
                    onPress={() => {
                      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
                        .toISOString()
                        .slice(0, 10);
                      void submitHeavyDeferral(assignment.id, tomorrow, 'tomorrow');
                    }}
                  />
                  <SecondaryButton
                    label="Next Week"
                    size="sm"
                    onPress={() => {
                      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                        .toISOString()
                        .slice(0, 10);
                      void submitHeavyDeferral(assignment.id, nextWeek, 'next week');
                    }}
                  />
                </View>
              )}

              {!isCompleted && !isUnresolved && isMyChore && (
                <View style={styles.actions}>
                  <View style={styles.primaryRow}>
                    <PrimaryButton
                      label="Mark as Done"
                      size="sm"
                      style={styles.flex}
                      onPress={() => void handleMarkDone(assignment.id, 'none')}
                    />
                    <SecondaryButton
                      label="+ Photo"
                      size="sm"
                      loading={photoBusyId === assignment.id}
                      loadingLabel="..."
                      onPress={() => promptPhotoProofSource(assignment.id)}
                    />
                  </View>
                  <TextButton
                    label={panelOpen ? 'Close Reassign Options' : 'Request Reassignment'}
                    size="sm"
                    onPress={() => void openSmartReassign(assignment.id)}
                  />
                </View>
              )}

              {panelOpen && (
                <View style={[styles.reassignPanel, { borderColor: colors.border }]}>
                  <Text style={[typography.label, { color: colors.text }]}>
                    Why do you need to reassign?
                  </Text>
                  <SegmentedPills
                    options={REASSIGN_REASONS}
                    value={selectedReason as (typeof REASSIGN_REASONS)[number]['value']}
                    onChange={(val) => setSelectedReason(val)}
                  />

                  {reassignBusy && !candidatesData ? (
                    <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                      Checking roommates&apos; schedules...
                    </Text>
                  ) : candidatesData ? (
                    <>
                      {candidatesData.allBusy ? (
                        <View style={styles.allBusyBox}>
                          <Text style={[typography.label, { color: colors.text }]}>
                            All roommates are busy on {candidatesData.dueDate}
                          </Text>
                          {candidatesData.canDeferWhenAllBusy ? (
                            <>
                              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                                Since this is a heavy chore (3 pts), you can flag it to move to
                                tomorrow or next week.
                              </Text>
                              <View style={styles.primaryRow}>
                                <PrimaryButton
                                  label="Move to Tomorrow"
                                  size="sm"
                                  style={styles.flex}
                                  loading={reassignBusy}
                                  onPress={() =>
                                    void submitHeavyDeferral(
                                      assignment.id,
                                      candidatesData.tomorrowDate,
                                      'tomorrow',
                                    )
                                  }
                                />
                                <SecondaryButton
                                  label="Next Week"
                                  size="sm"
                                  disabled={reassignBusy}
                                  onPress={() =>
                                    void submitHeavyDeferral(
                                      assignment.id,
                                      candidatesData.nextWeekDate,
                                      'next week',
                                    )
                                  }
                                />
                              </View>
                            </>
                          ) : (
                            <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                              Only heavy chores (3 pts) can be deferred to next week. You can still
                              ask a roommate below if they&apos;re willing to approve taking it.
                            </Text>
                          )}
                        </View>
                      ) : (
                        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                          Roomie checked schedules — available roommates are listed first:
                        </Text>
                      )}

                      {candidatesData.candidates.length > 0 && (
                        <>
                          <SegmentedPills
                            options={candidatesData.candidates.map((c) => ({
                              value: c.memberId,
                              label: `${c.displayName.split(' ')[0]} (${c.available ? 'Free' : 'Busy'})`,
                            }))}
                            value={selectedTargetId ?? candidatesData.candidates[0].memberId}
                            onChange={setSelectedTargetId}
                          />
                          <PrimaryButton
                            label="Send Request for Roommate Approval"
                            size="sm"
                            loading={reassignBusy}
                            loadingLabel="Sending..."
                            onPress={() => void submitReassign(assignment.id)}
                          />
                        </>
                      )}
                    </>
                  ) : null}
                </View>
              )}
            </Card>
          );
        })
      )}

      <PhotoLightboxModal
        visible={Boolean(lightbox)}
        uri={lightbox?.uri ?? null}
        title={lightbox?.title}
        subtitle={lightbox?.subtitle}
        onClose={() => setLightbox(null)}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  greetingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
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
    gap: spacing.md,
    backgroundColor: '#FFFDF5',
    borderColor: '#F6E8BE',
  },
  heroTitle: {
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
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
  dayLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F2E5BE',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 1,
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
  noticeCard: {
    paddingVertical: spacing.md,
  },
  card: { gap: spacing.sm + 2, backgroundColor: '#FFFEFA' },
  conflictCard: { backgroundColor: '#FFF5F0', borderColor: palette.peach },
  titleBlock: { gap: 2 },
  choreTitle: { fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  metaPillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F6F2E9',
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  proofWrap: { marginTop: spacing.xs },
  proofImage: { width: '100%', height: 180, borderRadius: radii.control },
  actions: { gap: spacing.xs, paddingTop: spacing.xs },
  primaryRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  reassignPanel: {
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  allBusyBox: {
    backgroundColor: '#FFF9E6',
    borderRadius: radii.control,
    padding: spacing.md,
    gap: spacing.sm,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
