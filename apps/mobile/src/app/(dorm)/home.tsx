import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import {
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
  ChoreIconBadge,
  EmptyState,
  ExpandableCalendarStrip,
  PhotoLightboxModal,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
  TextButton,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { selectLocalPhoto, takeLocalPhoto } from '@/features/auth/local-photo-picker';
import {
  type ReassignCandidatesResult,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { NotificationBellButton } from '@/features/notifications/notification-bell-button';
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
    refreshWorkspace,
    markAssignmentDone,
    getReassignCandidates,
    deferAssignmentToDate,
    requestReassignment,
  } = useRoomieWorkspace();

  useFocusEffect(
    useCallback(() => {
      void refreshWorkspace();
    }, [refreshWorkspace]),
  );
  const [filter, setFilter] = useState<ChoreFilter>('ALL');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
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

  if (!household) return null;

  const displayName = authState.user?.displayName ?? 'Roomie';
  const memberName = (memberId: string | null) =>
    memberId ? (household.members.find((m) => m.id === memberId)?.name ?? 'Roommate') : 'Unassigned';

  const isOwnerView = household.myRole === 'ADMIN';
  // Build calendar due markers for this tenant's own assigned chores
  const myAssignments = household.assignments.filter(
    (a) => a.assignedMemberId === household.myMemberId,
  );
  // Tenants only see their own assigned chores (plus any unresolved heavy chores needing deferral)
  const scopedAssignments = isOwnerView
    ? household.assignments
    : household.assignments.filter(
        (a) => a.assignedMemberId === household.myMemberId || a.status === 'UNRESOLVED',
      );

  const totalCount = scopedAssignments.length;
  const completedCount = scopedAssignments.filter((a) => a.status === 'COMPLETED').length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const calendarMarkedDates: Record<string, 'pending' | 'done'> = {};
  for (const a of myAssignments) {
    if (!a.dueDate) continue;
    const isDone = a.status === 'COMPLETED';
    if (!calendarMarkedDates[a.dueDate]) {
      calendarMarkedDates[a.dueDate] = isDone ? 'done' : 'pending';
    } else if (!isDone) {
      calendarMarkedDates[a.dueDate] = 'pending';
    }
  }
  const myChoresOnSelectedDate = myAssignments.filter((a) => a.dueDate === selectedDateKey);

  const filteredAssignments = scopedAssignments.filter((a) => {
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
            <UserAvatar
              displayName={displayName}
              avatarId={authState.user?.avatarId}
              avatarBg={authState.user?.avatarBg}
              photoUrl={authState.user?.photoUrl}
            />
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
          <NotificationBellButton />
        </View>
      </View>

      {/* Hero Expandable Calendar Card */}
      <Card variant="highlight" style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View style={styles.heroTitleRow}>
            <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
              Check your{' '}
            </Text>
            <View style={styles.highlightWrap}>
              <View style={styles.highlightBar} />
              <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
                schedule
              </Text>
            </View>
            <Text style={[typography.title, styles.heroTitle, { color: colors.text }]}>
              {' '}today
            </Text>
          </View>
          <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
            {completedCount} of {totalCount} {isOwnerView ? 'shared' : 'assigned'} chores done (
            {progressPct}%)
          </Text>
        </View>

        <ExpandableCalendarStrip
          markedDates={calendarMarkedDates}
          onSelectDate={setSelectedDateKey}
        />

        <View style={styles.dueSummaryBox}>
          <Text style={[typography.caption, styles.dueSummaryTitle, { color: colors.text }]}>
            Your cleaning due on {myChoresOnSelectedDate[0]?.dueLabel ?? selectedDateKey}
          </Text>
          {myChoresOnSelectedDate.length === 0 ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              No cleaning chores assigned to you on this day.
            </Text>
          ) : (
            myChoresOnSelectedDate.map((a) => (
              <View key={a.id} style={styles.dueSummaryRow}>
                <View
                  style={[
                    styles.dueBullet,
                    { backgroundColor: a.status === 'COMPLETED' ? '#16A34A' : '#E65A4F' },
                  ]}
                />
                <Text style={[typography.caption, styles.flex, { color: colors.text, fontWeight: '600' }]}>
                  {a.choreTitle}
                </Text>
                <Text
                  style={[
                    typography.caption,
                    {
                      color: a.status === 'COMPLETED' ? '#166534' : '#9A3412',
                      fontWeight: '700',
                    },
                  ]}>
                  {a.status === 'COMPLETED' ? 'Done' : 'Due'}
                </Text>
              </View>
            ))
          )}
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

      {/* Equal-Width Filter Pills */}
      <View style={styles.filterRow}>
        {(
          [
            {
              key: 'ALL',
              label: `All (${totalCount})`,
              icon: { ios: 'checklist', android: 'checklist', web: 'checklist' },
            },
            {
              key: 'PENDING',
              label: `Pending (${totalCount - completedCount})`,
              icon: { ios: 'clock.fill', android: 'schedule', web: 'schedule' },
            },
            {
              key: 'COMPLETED',
              label: `Done (${completedCount})`,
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
            scopedAssignments.length === 0
              ? 'No chores scheduled yet'
              : filter === 'COMPLETED'
                ? 'No completed chores yet'
                : 'All caught up!'
          }
          description={
            scopedAssignments.length === 0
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

              <View style={styles.choreTitleRow}>
                <ChoreIconBadge title={assignment.choreTitle} size="md" />
                <View style={[styles.titleBlock, styles.flex]}>
                  <Text style={[typography.heading, styles.choreTitle, { color: colors.text }]}>
                    {assignment.choreTitle}
                  </Text>
                  <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
                    {isUnresolved
                      ? assignment.conflictReason ?? `Everyone is busy on ${assignment.dueLabel}`
                      : `Assigned to ${memberName(assignment.assignedMemberId)}`}
                  </Text>
                </View>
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
  container: { gap: spacing.xl, paddingTop: spacing.xs },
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
  dueSummaryBox: {
    backgroundColor: '#FFF7E0',
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: '#F3E3B3',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 6,
  },
  dueSummaryTitle: {
    color: '#7A5400',
    fontWeight: '700',
  },
  dueSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dueBullet: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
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
  noticeCard: {
    paddingVertical: spacing.md,
  },
  card: { gap: spacing.sm + 2, backgroundColor: '#FFFEFA' },
  conflictCard: { backgroundColor: '#FFF5F0', borderColor: palette.peach },
  choreTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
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
