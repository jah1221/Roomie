import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
} from '@/components/ui';
import { useRoomieWorkspace } from '@/features/household/household-context';
import {
  type AppNotification,
  useNotifications,
} from '@/features/notifications/notifications-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getNotifVisual(type: string) {
  switch (type) {
    case 'CHORE_REMINDER':
    case 'PLAN_REMINDER':
      return { bg: '#FCEBC2', text: '#8A5D0F', label: 'Reminder' };
    case 'PLAN_READY':
    case 'PLAN_ACTIVATED':
      return { bg: '#DCF5E8', text: '#166534', label: 'Weekly Plan' };
    case 'MEMBER_REMOVED':
    case 'MEMBER_LEFT':
      return { bg: '#FFE6DC', text: '#9A3412', label: 'Unit Update' };
    case 'JOIN_APPROVED':
      return { bg: '#EFE6FC', text: '#5B21B6', label: 'New Member' };
    default:
      return { bg: '#F4EFE6', text: '#57534E', label: 'Update' };
  }
}

export default function NotificationsScreen() {
  const { colors } = useRoomieTheme();
  const { household, isHomeowner } = useRoomieWorkspace();
  const {
    notifications,
    unreadCount,
    browserAlertsPermission,
    enableBrowserAlerts,
    refreshNotifications,
    markRead,
    markAllRead,
  } = useNotifications();
  const [enablingAlerts, setEnablingAlerts] = useState(false);

  const isManagerOnlyOwner =
    isHomeowner && (!household || (household.myRole === 'ADMIN' && !household.adminParticipatesInChores));

  useFocusEffect(
    useCallback(() => {
      void refreshNotifications();
    }, [refreshNotifications]),
  );

  const handleOpenNotification = (item: AppNotification) => {
    if (!item.readAt) {
      void markRead(item.id);
    }
    if (item.type === 'MEMBER_REMOVED' || item.type === 'JOIN_REJECTED') {
      router.replace('/household');
      return;
    }
    if (item.type === 'CHORE_COMPLETED' || item.deepLink?.includes('evidences')) {
      router.push('/(owner)/evidences');
      return;
    }
    if (isManagerOnlyOwner || item.deepLink?.includes('units')) {
      router.push('/(owner)/units');
      return;
    }
    if (
      item.type === 'PLAN_READY' ||
      item.type === 'PLAN_REMINDER' ||
      item.type === 'PLAN_EXPIRED' ||
      item.type === 'CHANGE_REQUEST' ||
      item.type === 'CHANGE_REQUEST_RESOLVED' ||
      item.deepLink?.includes('fairness')
    ) {
      router.push('/(dorm)/fairness');
      return;
    }
    if (item.type === 'JOIN_APPROVED' || item.deepLink?.includes('schedule')) {
      router.push('/(dorm)/schedule');
      return;
    }
    if (
      item.type === 'MEMBER_LEFT' ||
      item.type === 'ADMIN_SUCCEEDED' ||
      item.deepLink?.includes('members') ||
      item.deepLink?.includes('household')
    ) {
      router.push('/(dorm)/members');
      return;
    }
    router.push('/(dorm)/home');
  };

  const handleEnableBrowserAlerts = async () => {
    setEnablingAlerts(true);
    try {
      await enableBrowserAlerts();
    } finally {
      setEnablingAlerts(false);
    }
  };

  return (
    <AppScreen wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Notifications"
        highlightWord="Notifications"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`
            : 'All caught up'
        }
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(main)'))}
        rightAction={
          unreadCount > 0 ? (
            <SecondaryButton
              label="Mark all read"
              size="sm"
              onPress={() => void markAllRead()}
            />
          ) : undefined
        }
      />

      {/* Optional Browser / PWA OS Alerts Card */}
      {Platform.OS === 'web' && browserAlertsPermission === 'default' && (
        <Card variant="highlight" style={styles.alertsCard}>
          <View style={styles.alertsTopRow}>
            <View
              style={[
                styles.bellSquircle,
                { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
              ]}>
              <SymbolView
                name={{ ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' }}
                tintColor={colors.warningText}
                size={20}
              />
            </View>
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]}>
                Browser &amp; PWA Alerts
              </Text>
              <Text style={[typography.caption, styles.alertsDesc, { color: colors.textSecondary }]}>
                Get instant device pop-ups for reminders, weekly plans, and swaps.
              </Text>
            </View>
          </View>
          <PrimaryButton
            label="Enable Alerts"
            size="sm"
            loading={enablingAlerts}
            loadingLabel="Waiting for browser..."
            onPress={() => void handleEnableBrowserAlerts()}
          />
        </Card>
      )}

      {Platform.OS === 'web' && browserAlertsPermission === 'granted' && (
        <View style={styles.enabledRow}>
          <StatusChip label="Browser & PWA alerts enabled" tone="success" />
        </View>
      )}

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="When a weekly chore plan is ready, a roommate asks to swap, or your homeowner sends a reminder, it will show up right here."
        />
      ) : (
        <View style={styles.list}>
          {notifications.map((item) => {
            const visual = getNotifVisual(item.type);
            const isUnread = !item.readAt;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => handleOpenNotification(item)}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Card
                style={[
                  styles.notifCard,
                  isUnread && {
                    backgroundColor: colors.surfaceHighlight,
                    borderColor: colors.clayBorder,
                  },
                ]}>
                  <View style={styles.notifHeader}>
                    <View style={[styles.typeBadge, { backgroundColor: visual.bg }]}>
                      <Text style={[typography.caption, { color: visual.text, fontWeight: '700' }]}>
                        {visual.label}
                      </Text>
                    </View>
                    <View style={styles.timeRow}>
                      <Text style={[typography.caption, { color: colors.textSecondary }]}>
                        {formatRelativeTime(item.createdAt)}
                      </Text>
                      {isUnread && <View style={styles.unreadDot} />}
                    </View>
                  </View>
                  <View style={styles.notifCopy}>
                    <Text style={[typography.label, { color: colors.text }]}>{item.title}</Text>
                    <Text style={[typography.supporting, { color: colors.textSecondary, lineHeight: 20 }]}>
                      {item.body}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl, paddingBottom: 40 },
  flex: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  alertsCard: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  alertsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bellSquircle: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#FDF2D6',
    borderWidth: 1,
    borderColor: '#F5E3B3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertsDesc: {
    lineHeight: 18,
    fontWeight: '500',
  },
  enabledRow: { flexDirection: 'row' },
  list: { gap: spacing.md },
  notifCard: {
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg + 2,
  },
  notifCardUnread: {
    borderWidth: 1.5,
    borderColor: palette.yellow,
    backgroundColor: '#FFFDF7',
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notifCopy: {
    gap: 4,
  },
  typeBadge: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#E65A4F',
  },
});
