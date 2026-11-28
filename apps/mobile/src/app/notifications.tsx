import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppScreen, Card, EmptyState, SecondaryButton, StatusChip } from '@/components/ui';
import { useRoomieWorkspace } from '@/features/household/household-context';
import {
  type AppNotification,
  useNotifications,
} from '@/features/notifications/notifications-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const webPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.08), inset 0 2px 3px rgba(255, 255, 255, 0.92)',
      } as object)
    : undefined;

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
      return { bg: '#FFF3C4', label: 'Reminder' };
    case 'PLAN_READY':
    case 'PLAN_ACTIVATED':
      return { bg: palette.mint, label: 'Weekly Plan' };
    case 'MEMBER_REMOVED':
    case 'MEMBER_LEFT':
      return { bg: palette.peach, label: 'Unit Update' };
    case 'JOIN_APPROVED':
      return { bg: palette.lavender, label: 'New Member' };
    default:
      return { bg: '#F4EFE6', label: 'Update' };
  }
}

export default function NotificationsScreen() {
  const { colors } = useRoomieTheme();
  const { household, isHomeowner } = useRoomieWorkspace();
  const {
    notifications,
    unreadCount,
    loading,
    browserAlertsPermission,
    enableBrowserAlerts,
    refreshNotifications,
    markRead,
    markAllRead,
  } = useNotifications();
  const [enablingAlerts, setEnablingAlerts] = useState(false);

  const isManagerOnlyOwner =
    isHomeowner && (!household || (household.myRole === 'ADMIN' && !household.adminParticipatesInChores));

  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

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
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(main)'))}
          style={({ pressed }) => [styles.circleBtn, webPillShadow, pressed && styles.pressed]}>
          <SymbolView
            name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
            tintColor={colors.text}
            size={18}
          />
        </Pressable>

        <View style={styles.flex}>
          <Text style={[typography.title, { color: colors.text }]}>Notifications</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {unreadCount > 0 ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh notifications"
          onPress={() => void refreshNotifications()}
          style={({ pressed }) => [styles.circleBtn, webPillShadow, pressed && styles.pressed]}>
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

      {/* Optional Browser / PWA OS Alerts Card */}
      {Platform.OS === 'web' && browserAlertsPermission === 'default' && (
        <Card variant="highlight" style={styles.alertsCard}>
          <View style={styles.rowBetween}>
            <View style={styles.flex}>
              <Text style={[typography.label, { color: colors.text }]}>
                Enable Browser & PWA Alerts
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Get instant device pop-up alerts for chore reminders, weekly plans, and swaps.
              </Text>
            </View>
            <SecondaryButton
              label={enablingAlerts ? 'Enabling...' : 'Enable'}
              size="sm"
              onPress={() => void handleEnableBrowserAlerts()}
              disabled={enablingAlerts}
            />
          </View>
        </Card>
      )}

      {Platform.OS === 'web' && browserAlertsPermission === 'granted' && (
        <View style={styles.enabledRow}>
          <StatusChip label="Browser & PWA alerts enabled" tone="success" />
        </View>
      )}

      {/* Action row */}
      {unreadCount > 0 && (
        <View style={styles.markAllRow}>
          <SecondaryButton
            label={`Mark all ${unreadCount} as read`}
            size="sm"
            onPress={() => void markAllRead()}
          />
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
                    isUnread && styles.notifCardUnread,
                  ]}>
                  <View style={styles.notifHeader}>
                    <View style={[styles.typeBadge, { backgroundColor: visual.bg }]}>
                      <Text style={[typography.caption, { color: palette.charcoal, fontWeight: '700' }]}>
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
                  <Text style={[typography.label, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[typography.body, { color: colors.textSecondary, fontSize: 14 }]}>
                    {item.body}
                  </Text>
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
  container: { gap: spacing.md, paddingBottom: 40 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  alertsCard: { gap: spacing.sm },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  enabledRow: { flexDirection: 'row' },
  markAllRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  list: { gap: spacing.sm },
  notifCard: { gap: 6 },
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
  typeBadge: {
    paddingHorizontal: 10,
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
