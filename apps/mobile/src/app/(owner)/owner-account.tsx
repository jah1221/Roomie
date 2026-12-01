import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  SecondaryButton,
  StatusChip,
  TextButton,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { useNotifications } from '@/features/notifications/notifications-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function OwnerAccountScreen() {
  const { colors } = useRoomieTheme();
  const { state: authState, logout } = useAuth();
  const { managedUnits } = useRoomieWorkspace();
  const { notifications, unreadCount, markRead } = useNotifications();

  return (
    <AppScreen tabbed contentContainerStyle={styles.container}>
      <AppHeader
        title="Homeowner Account"
        highlightWord="Account"
        subtitle={authState.user?.email ?? ''}
      />

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.profileRow}>
            <UserAvatar
              displayName={authState.user?.displayName ?? 'Homeowner'}
              avatarId={authState.user?.avatarId}
              avatarBg={authState.user?.avatarBg}
              photoUrl={authState.user?.photoUrl}
              size={48}
            />
            <Text style={[typography.heading, { color: colors.text }]}>
              {authState.user?.displayName ?? 'Homeowner'}
            </Text>
          </View>
          <StatusChip label={`${managedUnits.length} Unit${managedUnits.length === 1 ? '' : 's'}`} tone="warning" />
        </View>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Your dorm units, tenant records, and photo evidences stay saved when you log out.
        </Text>
        <SecondaryButton
          label="Log Out"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
        />
      </Card>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Notifications</Text>
          {unreadCount > 0 && <StatusChip label={`${unreadCount} new`} tone="warning" />}
        </View>
        {notifications.length === 0 ? (
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            No notifications yet.
          </Text>
        ) : (
          notifications.map((notif) => (
            <View key={notif.id} style={[styles.notifRow, { borderColor: colors.border }]}>
              {!notif.readAt && <View style={styles.unreadDot} />}
              <View style={styles.flex}>
                <Text style={[typography.label, { color: colors.text }]}>{notif.title}</Text>
                <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                  {notif.body}
                </Text>
              </View>
              {!notif.readAt && (
                <TextButton label="Read" onPress={() => void markRead(notif.id)} />
              )}
            </View>
          ))
        )}
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  card: { gap: spacing.md + 2, padding: spacing.xl },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1, gap: 2 },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: palette.yellow,
  },
});
