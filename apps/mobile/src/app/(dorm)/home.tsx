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
  DashboardSkeleton,
  EmptyState,
  ExpandableCalendarStrip,
  PhotoLightboxModal,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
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

type ChoreFilter = 'TODAY' | 'ALL' | 'COMPLETED';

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

function formatLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addLocalDaysKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatLocalDateKey(d);
}

export default function DormHomeScreen() {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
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
  const todayKey = formatLocalDateKey(new Date());
  const [filter, setFilter] = useState<ChoreFilter>('TODAY');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [submittingDoneId, setSubmittingDoneId] = useState<string | null>(null);
  const [stagedPhotosByAssignment, setStagedPhotosByAssignment] = useState<
    Record<
      string,
      Array<{
        uri: string;
        mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
        base64Data: string;
      }>
    >
  >({});
  const [statusNotice, setStatusNotice] = useState('');
  const [reassignOpenId, setReassignOpenId] = useState<string | null>(null);
  const [candidatesData, setCandidatesData] = useState<ReassignCandidatesResult | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>('Exam week');
  const [reassignBusy, setReassignBusy] = useState(false);
  const [lightbox, setLightbox] = useState<{ uri: string; title: string; subtitle: string } | null>(
    null,
  );

  if (!household) {
    return (
      <AppScreen tabbed wide>
        <DashboardSkeleton cards={3} />
      </AppScreen>
    );
  }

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
  const todayCount = scopedAssignments.filter(
    (a) => a.dueDate === todayKey || a.status === 'UNRESOLVED',
  ).length;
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
    if (filter === 'TODAY') return a.dueDate === todayKey || a.status === 'UNRESOLVED';
    if (filter === 'COMPLETED') return a.status === 'COMPLETED';
    return true;
  });

  const handleStagePhoto = async (assignmentId: string, photoSource: 'library' | 'camera') => {
    setStatusNotice('');
    const current = stagedPhotosByAssignment[assignmentId] ?? [];
    if (current.length >= 3) {
      setStatusNotice('You can attach up to 3 proof photos per chore.');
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
        const mimeType = (picked.mimeType ?? 'image/jpeg') as
          | 'image/jpeg'
          | 'image/png'
          | 'image/webp';
        setStagedPhotosByAssignment((prev) => {
          const existing = prev[assignmentId] ?? [];
          if (existing.length >= 3) return prev;
          return {
            ...prev,
            [assignmentId]: [
              ...existing,
              {
                uri: picked.uri,
                mimeType,
                base64Data: picked.base64!,
              },
            ],
          };
        });
      } else if (picked.status === 'error') {
        setStatusNotice(picked.message);
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Could not select photo.');
    } finally {
      setPhotoBusyId(null);
    }
  };

  const removeStagedPhoto = (assignmentId: string, index: number) => {
    setStagedPhotosByAssignment((prev) => {
      const nextList = (prev[assignmentId] ?? []).filter((_, idx) => idx !== index);
      if (nextList.length === 0) {
        const copy = { ...prev };
        delete copy[assignmentId];
        return copy;
      }
      return { ...prev, [assignmentId]: nextList };
    });
  };

  const handleMarkDone = async (assignmentId: string) => {
    if (submittingDoneId) return;
    setStatusNotice('');
    setSubmittingDoneId(assignmentId);
    const staged = stagedPhotosByAssignment[assignmentId] ?? [];
    try {
      await markAssignmentDone(
        assignmentId,
        staged.length > 0
          ? staged.map((p) => ({ mimeType: p.mimeType, base64Data: p.base64Data }))
          : null,
      );
      setStagedPhotosByAssignment((prev) => {
        if (!prev[assignmentId]) return prev;
        const copy = { ...prev };
        delete copy[assignmentId];
        return copy;
      });
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Could not mark chore as done.');
    } finally {
      setSubmittingDoneId(null);
    }
  };

  const promptPhotoProofSource = (assignmentId: string) => {
    if (Platform.OS === 'web') {
      void handleStagePhoto(assignmentId, 'library');
      return;
    }
    Alert.alert('Attach Photo Proof (up to 3)', 'Take a new photo or choose one from your library.', [
      { text: 'Take Photo', onPress: () => void handleStagePhoto(assignmentId, 'camera') },
      { text: 'Choose Photo', onPress: () => void handleStagePhoto(assignmentId, 'library') },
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
              style={({ pressed }) => [
                styles.circleIconBtn,
                { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
                !isDark && webPillShadow,
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                tintColor={colors.text}
                size={18}
              />
            </Pressable>
          ) : (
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
                  {household.name} • Student Renter
                </Text>
              </View>
            </Pressable>
          )}
          {household.myRole === 'ADMIN' && (
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]} numberOfLines={1}>
                Hello {displayName}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
                {household.name} • Homeowner
              </Text>
            </View>
          )}
        </View>

        <View style={styles.topIconRow}>
          <NotificationBellButton />
        </View>
      </View>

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

        <View
          style={[
            styles.dueSummaryBox,
            { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
          ]}>
          <Text style={[typography.caption, styles.dueSummaryTitle, { color: colors.warningText }]}>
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
              key: 'TODAY',
              label: `Today (${todayCount})`,
              icon: { ios: 'sun.max.fill', android: 'today', web: 'today' },
            },
            {
              key: 'ALL',
              label: `All (${totalCount})`,
              icon: { ios: 'checklist', android: 'checklist', web: 'checklist' },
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

      {household.previousWeekMissed.length > 0 && (
        <Card
          style={[
            styles.card,
            { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
          ]}>
          <View style={styles.titleTopLine}>
            <Text style={[typography.label, { color: colors.warningText }]}>
              Unfinished from last week ({household.previousWeekMissed.length})
            </Text>
            <StatusChip label="Rolled Over" tone="warning" />
          </View>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            These chores were not completed before the week ended (0 pts awarded). A fresh weekly
            plan has been generated automatically.
          </Text>
          {household.previousWeekMissed.slice(0, 4).map((missed) => (
            <View key={missed.id} style={styles.dueSummaryRow}>
              <View style={[styles.dueBullet, { backgroundColor: colors.dangerText }]} />
              <Text style={[typography.caption, styles.flex, { color: colors.text, fontWeight: '600' }]}>
                {missed.choreTitle}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {missed.dueLabel}
              </Text>
            </View>
          ))}
        </Card>
      )}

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
              : filter === 'TODAY'
                ? 'Nothing due today!'
                : filter === 'COMPLETED'
                  ? 'No completed chores yet'
                  : 'All caught up!'
          }
          description={
            scopedAssignments.length === 0
              ? "Upload your class schedule in the Schedule tab so your homeowner can create this week's fair plan."
              : filter === 'TODAY'
                ? 'You have no shared cleaning chores due today. Tap All to view your upcoming chores this week.'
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
              style={[
                styles.card,
                { backgroundColor: colors.card },
                isUnresolved && { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
              ]}>
              <View style={styles.choreTitleRow}>
                <ChoreIconBadge title={assignment.choreTitle} size="md" />
                <View style={[styles.titleBlock, styles.flex]}>
                  <View style={styles.titleTopLine}>
                    <Text
                      style={[typography.heading, styles.choreTitle, styles.flex, { color: colors.text }]}
                      numberOfLines={2}>
                      {assignment.choreTitle}
                    </Text>
                    {(isCompleted || isUnresolved || isHeavy) && (
                      <StatusChip
                        label={isCompleted ? 'Done' : isUnresolved ? 'Everyone Busy' : 'Heavy'}
                        tone={isCompleted ? 'success' : 'warning'}
                      />
                    )}
                  </View>
                  <Text style={[typography.caption, styles.metaLine, { color: colors.textSecondary }]}>
                    {isUnresolved
                      ? assignment.conflictReason ?? `Everyone is busy on ${assignment.dueLabel}`
                      : `${isOwnerView ? `${memberName(assignment.assignedMemberId)} • ` : ''}Due ${assignment.dueLabel} • ${assignment.recurrence === 'DAILY' ? 'Daily' : 'Weekly'} • ${assignment.points} pt${assignment.points > 1 ? 's' : ''}`}
                  </Text>
                </View>
              </View>

              {(() => {
                const proofUris =
                  assignment.proofPhotoUris && assignment.proofPhotoUris.length > 0
                    ? assignment.proofPhotoUris
                    : assignment.proofPhotoUri
                      ? [assignment.proofPhotoUri]
                      : [];
                if (proofUris.length === 0) return null;
                return (
                  <View style={styles.proofWrap}>
                    <View style={proofUris.length > 1 ? styles.proofGrid : undefined}>
                      {proofUris.map((uri, idx) => (
                        <Pressable
                          key={`${assignment.id}-proof-${idx}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Zoom photo proof ${idx + 1} for ${assignment.choreTitle}`}
                          onPress={() =>
                            setLightbox({
                              uri,
                              title: `${assignment.choreTitle} (${idx + 1}/${proofUris.length})`,
                              subtitle: `${memberName(assignment.assignedMemberId)} • ${assignment.dueLabel}`,
                            })
                          }
                          style={proofUris.length > 1 ? styles.proofThumbWrap : undefined}>
                          <Image
                            source={{ uri }}
                            style={proofUris.length > 1 ? styles.proofThumbImage : styles.proofImage}
                            contentFit="cover"
                            accessibilityLabel={`Photo proof ${idx + 1} for ${assignment.choreTitle}`}
                          />
                        </Pressable>
                      ))}
                    </View>
                    <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                      Tap photo to inspect full screen
                    </Text>
                  </View>
                );
              })()}

              {isUnresolved && isHeavy && (
                <View style={styles.primaryRow}>
                  <PrimaryButton
                    label="Move to Tomorrow"
                    size="sm"
                    style={styles.flex}
                    onPress={() => {
                      void submitHeavyDeferral(assignment.id, addLocalDaysKey(1), 'tomorrow');
                    }}
                  />
                  <SecondaryButton
                    label="Next Week"
                    size="sm"
                    onPress={() => {
                      void submitHeavyDeferral(assignment.id, addLocalDaysKey(7), 'next week');
                    }}
                  />
                </View>
              )}

              {!isCompleted && !isUnresolved && isMyChore && (() => {
                const stagedPhotos = stagedPhotosByAssignment[assignment.id] ?? [];
                const isSubmitting = submittingDoneId === assignment.id;
                return (
                  <View style={[styles.actions, { borderTopColor: colors.border }]}>
                    {stagedPhotos.length > 0 && (
                      <View
                        style={[
                          styles.stagedTray,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        ]}>
                        <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                          Attached proofs ({stagedPhotos.length}/3) — tap Mark as Done to submit
                        </Text>
                        <View style={styles.proofGrid}>
                          {stagedPhotos.map((photo, idx) => (
                            <View key={`${assignment.id}-staged-${idx}`} style={styles.stagedThumbWrap}>
                              <Image
                                source={{ uri: photo.uri }}
                                style={styles.stagedThumb}
                                contentFit="cover"
                                accessibilityLabel={`Staged proof photo ${idx + 1}`}
                              />
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Remove staged photo ${idx + 1}`}
                                onPress={() => removeStagedPhoto(assignment.id, idx)}
                                style={[
                                  styles.stagedRemoveBtn,
                                  { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
                                ]}>
                                <Text style={[styles.stagedRemoveText, { color: colors.dangerText }]}>
                                  ✕
                                </Text>
                              </Pressable>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    <View style={styles.primaryRow}>
                      <PrimaryButton
                        label={
                          stagedPhotos.length > 0
                            ? `Mark as Done (${stagedPhotos.length})`
                            : 'Mark as Done'
                        }
                        size="sm"
                        style={styles.flex}
                        loading={isSubmitting}
                        loadingLabel="Submitting..."
                        disabled={Boolean(submittingDoneId) || photoBusyId === assignment.id}
                        onPress={() => void handleMarkDone(assignment.id)}
                      />
                      <SecondaryButton
                        label={
                          stagedPhotos.length > 0
                            ? `+ Photo (${stagedPhotos.length}/3)`
                            : '+ Photo'
                        }
                        size="sm"
                        loading={photoBusyId === assignment.id}
                        loadingLabel="..."
                        disabled={stagedPhotos.length >= 3 || isSubmitting}
                        onPress={() => promptPhotoProofSource(assignment.id)}
                      />
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void openSmartReassign(assignment.id)}
                      style={({ pressed }) => [styles.reassignLinkBtn, pressed && { opacity: 0.7 }]}>
                      <SymbolView
                        name={{ ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' }}
                        tintColor={colors.textSecondary}
                        size={14}
                      />
                      <Text
                        style={[
                          typography.caption,
                          styles.reassignLinkText,
                          { color: colors.textSecondary },
                        ]}>
                        {panelOpen ? 'Close reassignment options' : 'Request reassignment'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })()}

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
                        <View style={[styles.allBusyBox, { backgroundColor: colors.warningBg }]}>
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
    minHeight: 44,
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
  card: { gap: spacing.md, backgroundColor: '#FFFEFA' },
  conflictCard: { backgroundColor: '#FFF5F0', borderColor: palette.peach },
  choreTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleTopLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleBlock: { gap: 4 },
  choreTitle: { fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  metaLine: { fontWeight: '500', lineHeight: 18 },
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
  proofGrid: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  proofThumbWrap: { flex: 1, minWidth: 90 },
  proofThumbImage: { width: '100%', height: 112, borderRadius: radii.control },
  stagedTray: {
    borderRadius: radii.control,
    borderWidth: 1,
    padding: spacing.sm + 2,
    gap: spacing.sm,
  },
  stagedThumbWrap: {
    position: 'relative',
    width: 82,
    height: 82,
    borderRadius: 12,
    overflow: 'visible',
  },
  stagedThumb: {
    width: 82,
    height: 82,
    borderRadius: 12,
  },
  stagedRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stagedRemoveText: {
    fontSize: 11,
    fontWeight: '800',
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F3EEE2',
  },
  reassignLinkBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.xs,
  },
  reassignLinkText: {
    fontWeight: '600',
  },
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
