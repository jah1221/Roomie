import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'destructive' | 'default';
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const modalCardShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 20px 44px rgba(45, 34, 15, 0.22), inset 0px 2px 3px rgba(255, 255, 255, 0.95)',
      } as const)
    : undefined;

const cancelPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 4px 10px rgba(92, 74, 38, 0.08), inset 0px 2px 3px rgba(255, 255, 255, 0.9)',
      } as const)
    : undefined;

const dangerPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 4px 12px rgba(180, 35, 24, 0.14), inset 0px 2px 3px rgba(255, 255, 255, 0.75), inset 0px -2px 4px rgba(180, 35, 24, 0.10)',
      } as const)
    : undefined;

const primaryPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 4px 12px rgba(212, 160, 23, 0.24), inset 0px 2px 3px rgba(255, 255, 255, 0.6)',
      } as const)
    : undefined;

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const { width } = useWindowDimensions();
  const isDestructive = tone === 'destructive';
  const compact = width < 390;

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [visible, loading, onCancel]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) onCancel();
      }}>
      <View
        style={[
          styles.backdrop,
          compact && { padding: spacing.lg },
          Platform.OS === 'web' && styles.backdropWeb,
        ]}>
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!loading) onCancel();
          }}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: colors.modalCardBg, borderColor: colors.pillBorder },
            compact && { padding: spacing.lg },
            !isDark && modalCardShadow,
          ]}>
          <View
            style={[
              styles.iconBadge,
              isDestructive
                ? { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder }
                : { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
            ]}>
            <SymbolView
              name={
                isDestructive
                  ? { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
                  : { ios: 'questionmark.circle.fill', android: 'help', web: 'help' }
              }
              tintColor={isDestructive ? colors.dangerText : colors.warningText}
              size={24}
            />
          </View>

          <Text style={[typography.heading, styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[typography.supporting, styles.message, { color: colors.textSecondary }]}>
            {message}
          </Text>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: loading }}
              disabled={loading}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.btn,
                { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
                !isDark && cancelPillShadow,
                pressed && styles.pressed,
                loading && { opacity: 0.55 },
              ]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={[typography.label, { color: colors.text }]}>
                {cancelLabel}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={loading ? `${confirmLabel} in progress` : confirmLabel}
              accessibilityState={{ disabled: loading, busy: loading }}
              disabled={loading}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.btn,
                isDestructive
                  ? { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder }
                  : styles.primaryBtn,
                !isDark && (isDestructive ? dangerPillShadow : primaryPillShadow),
                pressed && styles.pressed,
                loading && { opacity: 0.7 },
              ]}>
              {loading ? (
                <ActivityIndicator
                  size="small"
                  color={isDestructive ? colors.dangerText : palette.charcoal}
                />
              ) : (
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={[
                    typography.label,
                    { color: isDestructive ? colors.dangerText : palette.charcoal, fontWeight: '700' },
                  ]}>
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 22, 14, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  backdropWeb: {
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)',
  } as object,
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFDF7',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#EFE9DD',
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
    shadowColor: '#2D220F',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeDestructive: {
    backgroundColor: '#FEECE9',
    borderColor: '#F5C2B8',
  },
  iconBadgeDefault: {
    backgroundColor: '#FFF5D1',
    borderColor: '#F2D98D',
  },
  title: {
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    marginTop: spacing.xs,
  },
  btn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    shadowColor: '#8B7355',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EAE3D6',
  },
  dangerBtn: {
    backgroundColor: '#FEECE9',
    borderColor: '#F5C2B8',
    shadowColor: '#B42318',
  },
  primaryBtn: {
    backgroundColor: palette.yellow,
    borderColor: '#E8B830',
    shadowColor: '#B07D0A',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
});
