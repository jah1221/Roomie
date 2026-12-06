import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';

import { radii, spacing, typography, useRoomieTheme } from '@/theme';

const webBackClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.10), inset 0 2px 3px rgba(255, 255, 255, 0.95)',
      } as object)
    : undefined;

export type AppHeaderProps = ViewProps & {
  title: string;
  highlightWord?: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  rightAction?: ReactNode;
};

export function AppHeader({
  title,
  highlightWord,
  subtitle,
  onBack,
  backLabel = 'Back',
  rightAction,
  style,
  ...props
}: AppHeaderProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';

  const renderTitle = () => {
    if (!highlightWord) {
      return (
        <Text
          accessibilityRole="header"
          style={[typography.title, styles.titleText, { color: colors.text }]}>
          {title}
        </Text>
      );
    }
    const idx = title.toLowerCase().indexOf(highlightWord.toLowerCase());
    if (idx === -1) {
      return (
        <Text
          accessibilityRole="header"
          style={[typography.title, styles.titleText, { color: colors.text }]}>
          {title}
        </Text>
      );
    }
    const before = title.slice(0, idx);
    const match = title.slice(idx, idx + highlightWord.length);
    const after = title.slice(idx + highlightWord.length);

    return (
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={title}
        style={styles.highlightRow}>
        {Boolean(before) && (
          <Text style={[typography.title, styles.titleInline, { color: colors.text }]}>
            {before}
          </Text>
        )}
        <View style={styles.highlightWrap}>
          <View style={[styles.highlightBar, { backgroundColor: colors.highlightUnderline }]} />
          <Text style={[typography.title, styles.titleInline, { color: colors.text }]}>{match}</Text>
        </View>
        {Boolean(after) && (
          <Text style={[typography.title, styles.titleInline, { color: colors.text }]}>{after}</Text>
        )}
      </View>
    );
  };

  return (
    <View {...props} style={[styles.header, style]}>
      {onBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={({ pressed }) => [
            styles.backPill,
            !isDark && webBackClay,
            {
              backgroundColor: pressed ? colors.secondaryPressed : colors.card,
              borderColor: colors.pillBorder,
            },
          ]}>
          <Text style={[typography.supporting, styles.backText, { color: colors.text }]}>
            ← {backLabel}
          </Text>
        </Pressable>
      )}
      <View style={styles.titleRow}>
        {renderTitle()}
        {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
      </View>
      {Boolean(subtitle) && (
        <Text style={[typography.supporting, styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs + 3, paddingTop: spacing.xs, paddingBottom: spacing.xs },
  backPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    marginBottom: spacing.xs,
    shadowColor: '#8B7355',
    shadowOpacity: 0.09,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  backText: { fontWeight: '700' },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleText: { flex: 1, letterSpacing: -0.4, fontWeight: '800' },
  titleInline: { letterSpacing: -0.4, fontWeight: '800' },
  highlightRow: {
    flex: 1,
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
  rightAction: { flexShrink: 0 },
  subtitle: { lineHeight: 20 },
});
