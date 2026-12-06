import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNotifications } from '@/features/notifications/notifications-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const webToastShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 14px 32px rgba(45, 42, 38, 0.16), inset 0 2px 4px rgba(255, 255, 255, 0.95)',
      } as object)
    : undefined;

export function LiveNotificationBanner() {
  const insets = useSafeAreaInsets();
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const { liveToast, dismissToast, markRead } = useNotifications();

  if (!liveToast) return null;

  const handlePress = () => {
    void markRead(liveToast.id);
    dismissToast();
    router.push('/notifications');
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { top: Math.max(insets.top + 8, 16) }]}>
      <Pressable
        accessibilityRole="button"
        onPress={handlePress}
        style={({ pressed }) => [
          styles.banner,
          { backgroundColor: colors.modalCardBg, borderColor: colors.clayBorder },
          !isDark && webToastShadow,
          pressed && styles.pressed,
        ]}>
        <View style={[styles.iconCircle, { backgroundColor: colors.warningBg }]}>
          <SymbolView
            name={{ ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' }}
            tintColor={colors.warningText}
            size={18}
          />
        </View>
        <View style={styles.textCol}>
          <Text style={[typography.label, { color: colors.text }]} numberOfLines={1}>
            {liveToast.title}
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={2}>
            {liveToast.body}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          onPress={(e) => {
            e.stopPropagation();
            dismissToast();
          }}
          hitSlop={10}
          style={[styles.closeBtn, { backgroundColor: colors.pillBg }]}>
          <SymbolView
            name={{ ios: 'xmark', android: 'close', web: 'close' }}
            tintColor={colors.textSecondary}
            size={14}
          />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    alignItems: 'center',
    zIndex: 999,
  },
  banner: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.card,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: palette.yellow,
    shadowColor: '#2D2A26',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF3C4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F5EFE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
