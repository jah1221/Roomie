import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppScreen,
  Card,
  ChoreIconBadge,
  ConfirmModal,
  DashboardSkeleton,
  EmptyState,
  PhotoLightboxModal,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
  TextField,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import {
  MOBILE_CLEANING_PRESETS,
  type MobileRecurrence,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { shareInviteCode } from '@/features/pwa/share-invite';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const RECURRENCE_OPTIONS = [
  { value: 'DAILY', label: 'Daily (1 pt)' },
  { value: 'WEEKLY', label: 'Weekly (2 pts)' },
] as const;

const AVATAR_SWATCHES = [palette.mint, palette.lavender, palette.peach, palette.yellow] as const;

const webPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.08), inset 0 2px 3px rgba(255, 255, 255, 0.92)',
      } as object)
    : undefined;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'T'
  );
}

export default function UnitMonitorScreen() {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const { isAuthenticated, state: authState } = useAuth();
  const {
    household,
    hydrated,
    loading,
    refreshWorkspace,
    generateWeeklyPlan,
    sendChoreReminders,
    removeMember,
    addChore,
  } = useRoomieWorkspace();

  const [planBusy, setPlanBusy] = useState(false);
  const [remindBusy, setRemindBusy] = useState(false);
  const [choreBusy, setChoreBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ memberId: string; name: string } | null>(null);
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [expandedGroupKey, setExpandedGroupKey] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [notice, setNotice] = useState('');
  const [showAddChore, setShowAddChore] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customRecurrence, setCustomRecurrence] = useState<MobileRecurrence>('WEEKLY');
  const [lightbox, setLightbox] = useState<{ uri: string; title: string; subtitle: string } | null>(
    null,
  );

  if (authState.hydrating || (isAuthenticated && !hydrated)) {
    return (
      <AppScreen wide>
        <DashboardSkeleton cards={3} compactHeader />
      </AppScreen>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/auth/sign-in" />;
  }

  if (!household) {
    if (loading) {
      return (
        <AppScreen wide>
          <DashboardSkeleton cards={3} compactHeader />
        </AppScreen>
      );
    }
    return (
      <View style={[styles.centerLoading, { backgroundColor: colors.page }]}>
        <Card style={styles.card}>
          <Text style={[typography.heading, { color: colors.text }]}>No unit selected</Text>
          <PrimaryButton
            label="Back to All Units"
            onPress={() => router.replace('/(owner)/units')}
          />
        </Card>
      </View>
    );
  }

  if (household.myRole !== 'ADMIN') {
    return <Redirect href="/(dorm)/home" />;
  }

  const tenants = household.members.filter((m) => m.participatesInChores);
  const readyTenantsCount = tenants.filter((m) => m.hasSubmittedAvailability).length;
  const totalAssignments = household.assignments.length;
  const completedAssignments = household.assignments.filter((a) => a.status === 'COMPLETED').length;
  const progressPct =
    totalAssignments > 0 ? Math.round((completedAssignments / totalAssignments) * 100) : 0;

  const memberName = (memberId: string | null) =>
    memberId ? (household.members.find((m) => m.id === memberId)?.name ?? 'Tenant') : 'Unassigned';

  const remainingPresets = MOBILE_CLEANING_PRESETS.filter(
    (p) => !household.chores.some((c) => c.title === p.title),
  );

  const handleShareCode = async () => {
    const outcome = await shareInviteCode(household.name, household.inviteCode);
    if (outcome === 'copied') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCreateWeeklyPlan = async () => {
    setPlanBusy(true);
    setNotice('');
    try {
      await generateWeeklyPlan();
      setNotice('Weekly plan generated! Tenants have been notified to review and approve.');
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'Could not generate weekly plan right now.',
      );
    } finally {
      setPlanBusy(false);
    }
  };

  const handleSendReminders = async () => {
    setRemindBusy(true);
    setNotice('');
    try {
      const res = await sendChoreReminders();
      if (res.notifiedCount > 0) {
        setNotice(
          `Sent app reminders to ${res.notifiedCount} tenant${res.notifiedCount === 1 ? '' : 's'}!`,
        );
      } else if (res.reason === 'ALL_COMPLETED') {
        setNotice('All chores in this unit are already completed!');
      } else {
        setNotice('No pending approvals or chores to remind right now.');
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not send reminders right now.');
    } finally {
      setRemindBusy(false);
    }
  };

  const handleRemoveTenant = (memberId: string, name: string) => {
    setRemoveTarget({ memberId, name });
    setRemoveModalOpen(true);
  };

  const confirmRemoveTenant = async () => {
    if (!removeTarget || removingId) return;
    const { memberId, name } = removeTarget;
    setRemovingId(memberId);
    setNotice('');
    try {
      const res = await removeMember(memberId);
      setRemoveModalOpen(false);
      setNotice(
        res.unresolvedAssignmentsCount > 0
          ? `${name} was removed. ${res.unresolvedAssignmentsCount} unfinished chore(s) marked unresolved for reassignment.`
          : `${name} was removed from ${household.name}.`,
      );
    } catch (err) {
      setRemoveModalOpen(false);
      setNotice(err instanceof Error ? err.message : 'Could not remove tenant.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleAddChore = async () => {
    if (customTitle.trim().length < 2 || choreBusy) return;
    setChoreBusy(true);
    setNotice('');
    try {
      await addChore({
        title: customTitle.trim(),
        description: 'Shared dorm cleaning task',
        effort: customRecurrence === 'DAILY' ? 'LIGHT' : 'MEDIUM',
        points: customRecurrence === 'DAILY' ? 1 : 2,
        recurrence: customRecurrence,
      });
      setCustomTitle('');
      setShowAddChore(false);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not add chore.');
    } finally {
      setChoreBusy(false);
    }
  };

  return (
    <AppScreen wide keyboardAvoiding contentContainerStyle={styles.container}>
      {/* Clean Details Top Bar (like Tasks Details reference) */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to All Units"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(owner)/units'))}
          style={({ pressed }) => [
            styles.circleBtn,
            { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
            !isDark && webPillShadow,
            pressed && styles.pressed,
          ]}>
          <SymbolView
            name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
            tintColor={colors.text}
            size={20}
          />
        </Pressable>

        <Text style={[typography.heading, { color: colors.text }]}>Unit Details</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh unit"
          onPress={() => void refreshWorkspace(household.id)}
          style={({ pressed }) => [
            styles.circleBtn,
            { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
            !isDark && webPillShadow,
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
      </View>

      {/* Hero Summary Header + Circular Progress Ring */}
      <Card
        variant="highlight"
        style={[
          styles.heroCard,
          { backgroundColor: colors.surfaceHighlight, borderColor: colors.clayBorder },
        ]}>
        <View style={styles.heroTopRow}>
          <View style={styles.flex}>
            <Text style={[typography.title, styles.unitHeading, { color: colors.text }]}>
              {household.name}
            </Text>
            <StatusChip
              label={
                household.planStatus === 'ACTIVE'
                  ? 'Active Plan'
                  : household.planStatus === 'PENDING_APPROVAL'
                    ? `${household.approvedMemberIds.length}/${tenants.length} Approved`
                    : 'Ready for Weekly Plan'
              }
              tone={
                household.planStatus === 'ACTIVE'
                  ? 'success'
                  : household.planStatus === 'PENDING_APPROVAL'
                    ? 'warning'
                    : 'neutral'
              }
            />
          </View>

          <View style={styles.progressRing}>
            <View
              style={[styles.progressRingInner, { backgroundColor: colors.surfaceHighlight }]}>
              <Text style={[typography.label, styles.tabular, { color: colors.text }]}>
                {progressPct}%
              </Text>
            </View>
          </View>
        </View>

        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Monitor cleanliness progress, assigned tenants, and photo proofs. Tenants handle schedule
          uploads and reassignments among themselves.
        </Text>

        {/* Side-by-side Members & Invite Code Pills */}
        <View style={styles.pillGrid}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showMembers ? 'Hide unit members' : 'View unit members'}
            onPress={() => setShowMembers((prev) => !prev)}
            style={({ pressed }) => [
              styles.infoPillCard,
              { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
              showMembers && { backgroundColor: colors.warningBg, borderColor: colors.clayBorder },
              !isDark && webPillShadow,
              pressed && styles.pressed,
            ]}>
            <View style={styles.pillHeaderRow}>
              <Text
                style={[
                  typography.caption,
                  { color: showMembers ? '#7A5400' : colors.textSecondary, fontWeight: showMembers ? '700' : '500' },
                ]}>
                Tenants Ready
              </Text>
              <SymbolView
                name={
                  showMembers
                    ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
                    : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
                }
                tintColor={showMembers ? '#7A5400' : colors.textSecondary}
                size={15}
              />
            </View>
            <View style={styles.pillValueRow}>
              <View style={styles.avatarStack}>
                {tenants.slice(0, 3).map((t, idx) => (
                  <View
                    key={t.id}
                    style={[
                      styles.miniAvatar,
                      {
                        backgroundColor: AVATAR_SWATCHES[idx % AVATAR_SWATCHES.length],
                        marginLeft: idx === 0 ? 0 : -8,
                      },
                    ]}>
                    <Text style={styles.miniInitials}>{getInitials(t.name)}</Text>
                  </View>
                ))}
              </View>
              <Text style={[typography.label, styles.tabular, { color: colors.text }]}>
                {readyTenantsCount}/{tenants.length}
              </Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Copy invite code ${household.inviteCode}`}
            onPress={() => void handleShareCode()}
            style={({ pressed }) => [
              styles.infoPillCard,
              { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
              copiedCode && {
                backgroundColor: isDark ? '#1D3326' : '#DCFCE7',
                borderColor: isDark ? '#2E5C42' : '#86EFAC',
              },
              !isDark && webPillShadow,
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                typography.caption,
                { color: copiedCode ? (isDark ? '#86EFAC' : '#15803D') : colors.textSecondary },
              ]}>
              {copiedCode ? 'Copied to clipboard!' : 'Invite Code (Tap to Copy)'}
            </Text>
            <View style={styles.pillValueRow}>
              <SymbolView
                name={
                  copiedCode
                    ? { ios: 'checkmark', android: 'check', web: 'check' }
                    : { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }
                }
                tintColor={copiedCode ? (isDark ? '#86EFAC' : '#15803D') : colors.warningText}
                size={15}
              />
              <Text selectable style={[typography.label, styles.inviteCode, { color: colors.text }]}>
                {household.inviteCode || '—'}
              </Text>
            </View>
          </Pressable>
        </View>

        {showMembers && (
          <View
            style={[
              styles.membersDrawer,
              { backgroundColor: colors.card, borderColor: colors.clayBorder },
              !isDark && webPillShadow,
            ]}>
            <View style={styles.rowBetween}>
              <Text style={[typography.label, { color: colors.text }]}>Unit Members</Text>
              <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                {readyTenantsCount}/{tenants.length} schedules ready
              </Text>
            </View>
            {household.members.map((member, idx) => (
              <View
                key={member.id}
                style={[
                  styles.memberRow,
                  { borderColor: '#F3EEE2' },
                  idx === 0 && { borderTopWidth: 1, marginTop: 4 },
                ]}>
                <View style={styles.memberIdentity}>
                  <View
                    style={[
                      styles.memberAvatar,
                      { backgroundColor: AVATAR_SWATCHES[idx % AVATAR_SWATCHES.length] },
                    ]}>
                    <Text style={[typography.caption, { color: palette.charcoal }]}>
                      {getInitials(member.name)}
                    </Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={[typography.label, { color: colors.text }]}>{member.name}</Text>
                    <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '500' }]}>
                      {member.role === 'ADMIN'
                        ? member.participatesInChores
                          ? 'Homeowner (Shares Chores)'
                          : 'Homeowner (Monitor Only)'
                        : `Tenant • ${member.fourWeekCompletedPoints} pts`}
                    </Text>
                  </View>
                </View>
                {member.role === 'ADMIN' ? (
                  <StatusChip label="Owner" tone="warning" />
                ) : (
                  <View style={styles.memberActions}>
                    <StatusChip
                      label={member.hasSubmittedAvailability ? 'Schedule Ready' : 'Waiting'}
                      tone={member.hasSubmittedAvailability ? 'success' : 'neutral'}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${member.name}`}
                      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                      disabled={removingId === member.id}
                      onPress={() => handleRemoveTenant(member.id, member.name)}
                      style={({ pressed }) => [
                        styles.removePill,
                        pressed && styles.pressed,
                        removingId === member.id && { opacity: 0.5 },
                      ]}>
                      <Text style={styles.removePillText}>
                        {removingId === member.id ? '...' : 'Remove'}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        <View style={styles.actionRow}>
          <PrimaryButton
            label={
              household.planStatus === 'NONE' ? 'Create Weekly Plan' : 'Generate New Weekly Plan'
            }
            size="sm"
            style={styles.flex}
            loading={planBusy}
            loadingLabel="Creating..."
            onPress={() => void handleCreateWeeklyPlan()}
          />
          {(household.planStatus === 'PENDING_APPROVAL' || household.planStatus === 'ACTIVE') && (
            <SecondaryButton
              label="Send Reminders"
              size="sm"
              loading={remindBusy}
              loadingLabel="Sending..."
              onPress={() => void handleSendReminders()}
            />
          )}
        </View>

        {Boolean(notice) && (
          <Text style={[typography.supporting, { color: colors.text }]}>{notice}</Text>
        )}
      </Card>

      {/* Cleaning Progress & Proofs */}
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>
            Cleaning Progress &amp; Proofs
          </Text>
          <Text style={[typography.caption, styles.tabular, { color: colors.text }]}>
            {completedAssignments}/{totalAssignments} done
          </Text>
        </View>
        <View style={[styles.barTrack, { backgroundColor: colors.disabled }]}>
          <View
            style={[
              styles.barFill,
              { width: `${Math.max(progressPct, completedAssignments > 0 ? 10 : 0)}%` },
            ]}
          />
        </View>

        {household.assignments.length === 0 ? (
          <EmptyState
            title="No assigned chores yet"
            description="Tap Create Weekly Plan above after tenants join and add their schedules."
          />
        ) : (
          (() => {
            const groups: Array<{
              key: string;
              label: string;
              isUnassigned: boolean;
              swatch: string;
              items: typeof household.assignments;
            }> = [];

            const unassignedItems = household.assignments.filter(
              (a) => a.status === 'UNRESOLVED' || !a.assignedMemberId,
            );
            if (unassignedItems.length > 0) {
              groups.push({
                key: '__UNASSIGNED__',
                label: 'Unassigned / Unresolved',
                isUnassigned: true,
                swatch: '#FCEBC2',
                items: unassignedItems,
              });
            }

            tenants.forEach((tenant, idx) => {
              const items = household.assignments.filter(
                (a) => a.assignedMemberId === tenant.id && a.status !== 'UNRESOLVED',
              );
              if (items.length > 0) {
                groups.push({
                  key: tenant.id,
                  label: tenant.name,
                  isUnassigned: false,
                  swatch: AVATAR_SWATCHES[idx % AVATAR_SWATCHES.length],
                  items,
                });
              }
            });

            return (
              <View style={styles.accordionList}>
                {groups.map((group) => {
                  const isOpen = expandedGroupKey === group.key;
                  const groupDone = group.items.filter((a) => a.status === 'COMPLETED').length;
                  const groupProofs = group.items.filter((a) => Boolean(a.proofPhotoUri)).length;

                  return (
                    <View
                      key={group.key}
                      style={[
                        styles.accordionCard,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: isOpen ? palette.yellow : colors.border,
                        },
                      ]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        onPress={() => setExpandedGroupKey(isOpen ? null : group.key)}
                        style={({ pressed }) => [
                          styles.accordionHeader,
                          pressed && styles.pressed,
                        ]}>
                        <View style={styles.memberIdentity}>
                          <View style={[styles.memberAvatar, { backgroundColor: group.swatch }]}>
                            <Text style={[typography.caption, { color: palette.charcoal }]}>
                              {group.isUnassigned ? '!' : getInitials(group.label)}
                            </Text>
                          </View>
                          <View style={styles.flex}>
                            <Text style={[typography.label, { color: colors.text }]}>
                              {group.label}
                            </Text>
                            <Text style={[typography.caption, { color: colors.textSecondary }]}>
                              {group.isUnassigned
                                ? `${group.items.length} chore${group.items.length === 1 ? '' : 's'} need reassignment`
                                : `${groupDone}/${group.items.length} done${groupProofs > 0 ? ` • ${groupProofs} proof${groupProofs === 1 ? '' : 's'}` : ''}`}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.accordionRight}>
                          <StatusChip
                            label={
                              group.isUnassigned
                                ? `${group.items.length} Unresolved`
                                : `${groupDone}/${group.items.length}`
                            }
                            tone={
                              group.isUnassigned
                                ? 'warning'
                                : groupDone === group.items.length
                                  ? 'success'
                                  : 'neutral'
                            }
                          />
                          <SymbolView
                            name={
                              isOpen
                                ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
                                : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
                            }
                            tintColor={colors.textSecondary}
                            size={16}
                          />
                        </View>
                      </Pressable>

                      {isOpen && (
                        <View style={styles.accordionBody}>
                          {(() => {
                            const byDay = new Map<string, typeof group.items>();
                            for (const item of group.items) {
                              const list = byDay.get(item.dueLabel) ?? [];
                              list.push(item);
                              byDay.set(item.dueLabel, list);
                            }
                            return Array.from(byDay.entries()).map(([dayLabel, dayItems]) => (
                              <View
                                key={dayLabel}
                                style={[styles.dayGroupBlock, { borderColor: colors.border }]}>
                                <View
                                  style={[
                                    styles.dayGroupPill,
                                    { backgroundColor: colors.warningBg },
                                  ]}>
                                  <Text
                                    style={[
                                      typography.caption,
                                      styles.dayGroupPillText,
                                      { color: colors.warningText },
                                    ]}>
                                    {dayLabel}
                                  </Text>
                                </View>
                                {dayItems.map((assignment) => {
                                  const isCompleted = assignment.status === 'COMPLETED';
                                  const isUnresolved = assignment.status === 'UNRESOLVED';
                                  return (
                                    <View key={assignment.id} style={styles.dayChoreItem}>
                                      <View style={styles.rowBetween}>
                                        <View style={styles.choreRowLeft}>
                                          <ChoreIconBadge title={assignment.choreTitle} size="sm" />
                                          <Text
                                            style={[
                                              typography.label,
                                              styles.flex,
                                              { color: colors.text },
                                            ]}>
                                            {assignment.choreTitle}
                                          </Text>
                                        </View>
                                        <StatusChip
                                          label={
                                            isCompleted
                                              ? 'Done'
                                              : isUnresolved
                                                ? 'Unresolved'
                                                : assignment.status === 'ASSIGNED'
                                                  ? 'Assigned'
                                                  : 'Pending'
                                          }
                                          tone={
                                            isCompleted
                                              ? 'success'
                                              : isUnresolved
                                                ? 'warning'
                                                : 'info'
                                          }
                                        />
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
                                          <View>
                                            <View style={proofUris.length > 1 ? styles.proofGrid : undefined}>
                                              {proofUris.map((uri, idx) => (
                                                <Pressable
                                                  key={`${assignment.id}-proof-${idx}`}
                                                  accessibilityRole="button"
                                                  accessibilityLabel={`Zoom photo proof ${idx + 1} for ${assignment.choreTitle}`}
                                                  onPress={() =>
                                                    setLightbox({
                                                      uri,
                                                      title: `${assignment.choreTitle}${proofUris.length > 1 ? ` (${idx + 1}/${proofUris.length})` : ''}`,
                                                      subtitle: `${group.label} • ${assignment.dueLabel}`,
                                                    })
                                                  }
                                                  style={proofUris.length > 1 ? styles.proofThumbWrap : undefined}>
                                                  <Image
                                                    source={{ uri }}
                                                    style={proofUris.length > 1 ? styles.proofThumb : styles.proofImage}
                                                    contentFit="cover"
                                                    accessibilityLabel={`Photo proof ${idx + 1} for ${assignment.choreTitle}`}
                                                  />
                                                </Pressable>
                                              ))}
                                            </View>
                                            <Text
                                              style={[
                                                typography.caption,
                                                { color: colors.textSecondary, marginTop: 4 },
                                              ]}>
                                              Tap photo to inspect full screen
                                            </Text>
                                          </View>
                                        );
                                      })()}
                                    </View>
                                  );
                                })}
                              </View>
                            ));
                          })()}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            );
          })()
        )}
      </Card>

      {/* Unit Shared Chores */}
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>
            Unit Shared Chores ({household.chores.length})
          </Text>
          <SecondaryButton
            label={showAddChore ? 'Close' : '+ Add Chore'}
            size="sm"
            onPress={() => setShowAddChore((prev) => !prev)}
          />
        </View>

        {household.chores.map((chore) => (
          <View key={chore.id} style={[styles.memberRow, { borderColor: colors.border }]}>
            <View style={styles.choreRowLeft}>
              <ChoreIconBadge title={chore.title} size="md" />
              <View style={styles.flex}>
                <Text style={[typography.label, { color: colors.text }]}>{chore.title}</Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {chore.recurrence === 'DAILY' ? 'Daily' : 'Weekly'} • {chore.points} pt
                  {chore.points > 1 ? 's' : ''}
                </Text>
              </View>
            </View>
          </View>
        ))}

        {showAddChore && (
          <View style={[styles.assignmentRow, { borderColor: colors.border }]}>
            <TextField
              label="New shared cleaning chore"
              placeholder="e.g., Mop shared hallway"
              value={customTitle}
              onChangeText={setCustomTitle}
            />
            <SegmentedPills
              options={RECURRENCE_OPTIONS}
              value={customRecurrence}
              onChange={setCustomRecurrence}
            />
            <PrimaryButton label="Save Chore" onPress={() => void handleAddChore()} />
            {remainingPresets.map((preset) => (
              <SecondaryButton
                key={preset.key}
                size="sm"
                label={`+ ${preset.title} (${preset.recurrence === 'DAILY' ? 'Daily' : 'Weekly'})`}
                onPress={() =>
                  void addChore({
                    title: preset.title,
                    description: preset.description,
                    effort: preset.effort,
                    points: preset.points,
                    recurrence: preset.recurrence,
                  })
                }
              />
            ))}
          </View>
        )}
      </Card>

      <PhotoLightboxModal
        visible={Boolean(lightbox)}
        uri={lightbox?.uri ?? null}
        title={lightbox?.title}
        subtitle={lightbox?.subtitle}
        onClose={() => setLightbox(null)}
      />

      <ConfirmModal
        visible={removeModalOpen && Boolean(removeTarget)}
        tone="destructive"
        title="Remove Tenant?"
        message={
          removeTarget
            ? `Remove ${removeTarget.name} from ${household.name}? Their unfinished chores will be marked unresolved for reassignment.`
            : ''
        }
        confirmLabel="Remove"
        loading={Boolean(removingId)}
        onCancel={() => setRemoveModalOpen(false)}
        onConfirm={() => void confirmRemoveTenant()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  centerLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  container: { gap: spacing.xl, paddingTop: spacing.xs },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    gap: spacing.md,
    backgroundColor: '#FFFDF5',
    borderColor: '#F6E8BE',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  unitHeading: {
    fontSize: 25,
    lineHeight: 31,
    letterSpacing: -0.4,
    marginBottom: spacing.xs,
  },
  progressRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: palette.yellow,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingInner: {
    width: '100%',
    height: '100%',
    borderRadius: 27,
    backgroundColor: '#FFFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  infoPillCard: {
    flex: 1,
    minWidth: 145,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EFEAE0',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 6,
  },
  infoPillCardActive: {
    backgroundColor: '#FFF7D6',
    borderColor: '#E8B830',
  },
  pillHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  membersDrawer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3E3B3',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    gap: 4,
  },
  pillValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniInitials: {
    fontSize: 10,
    fontWeight: '700',
    color: palette.charcoal,
  },
  inviteCode: { letterSpacing: 2 },
  card: { gap: spacing.md + 2, padding: spacing.xl },
  flex: { flex: 1, gap: 2 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  actionRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  memberIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  choreRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  memberAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assignmentRow: {
    gap: spacing.xs,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
  },
  accordionList: {
    gap: spacing.sm,
  },
  accordionCard: {
    borderWidth: 1.5,
    borderRadius: 18,
    backgroundColor: '#FFFDF8',
    padding: 12,
    gap: spacing.sm,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  accordionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accordionBody: {
    gap: spacing.sm,
    paddingTop: 2,
  },
  dayGroupBlock: {
    gap: spacing.sm,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
  },
  dayGroupPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: '#FCEBC2',
  },
  dayGroupPillText: {
    color: '#7D560F',
    fontWeight: '800',
  },
  dayChoreItem: {
    gap: spacing.xs,
    paddingLeft: 4,
  },
  barTrack: { height: 10, borderRadius: radii.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radii.pill, backgroundColor: palette.yellow },
  proofImage: { width: '100%', height: 180, borderRadius: radii.control, marginTop: spacing.xs },
  proofGrid: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.xs },
  proofThumbWrap: { flex: 1, minWidth: 88 },
  proofThumb: { width: '100%', height: 112, borderRadius: radii.control },
  tabular: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
});
