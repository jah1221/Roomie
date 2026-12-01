import { Image } from 'expo-image';
import { useState, type PropsWithChildren } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, StatusChip, TextButton } from '@/components/ui';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

const ROOMIE_WORDMARK = require('../../../assets/images/roomie-wordmark-3d.png');
const ROOMIE_HERO_SCENE = require('../../../assets/images/roomie-house-scene-3d.png');

const webBackClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.10), inset 0 2px 3px rgba(255, 255, 255, 0.95)',
      } as object)
    : undefined;

export function AuthHeader({
  title,
  highlightWord,
  subtitle,
  onBack,
  backLabel = 'Back',
  compact = false,
}: {
  title: string;
  highlightWord?: string;
  subtitle: string;
  onBack?: () => void;
  backLabel?: string;
  compact?: boolean;
}) {
  const { colors } = useRoomieTheme();

  const renderTitle = () => {
    if (!highlightWord) {
      return (
        <Text
          accessibilityRole="header"
          style={[typography.title, authStyles.title, authStyles.center, { color: colors.text }]}>
          {title}
        </Text>
      );
    }
    const idx = title.toLowerCase().indexOf(highlightWord.toLowerCase());
    if (idx === -1) {
      return (
        <Text
          accessibilityRole="header"
          style={[typography.title, authStyles.title, authStyles.center, { color: colors.text }]}>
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
        style={authStyles.headingRow}>
        {Boolean(before) && (
          <Text style={[typography.title, authStyles.title, { color: colors.text }]}>
            {before}
          </Text>
        )}
        <View style={authStyles.highlightWrap}>
          <View style={authStyles.highlightBar} />
          <Text style={[typography.title, authStyles.title, { color: colors.text }]}>{match}</Text>
        </View>
        {Boolean(after) && (
          <Text style={[typography.title, authStyles.title, { color: colors.text }]}>{after}</Text>
        )}
      </View>
    );
  };

  return (
    <View style={authStyles.header}>
      {onBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={({ pressed }) => [
            authStyles.backPill,
            webBackClay,
            {
              backgroundColor: pressed ? colors.secondaryPressed : colors.card,
              borderColor: '#EFEAE0',
            },
          ]}>
          <Text style={[typography.supporting, authStyles.backText, { color: colors.text }]}>
            ← {backLabel}
          </Text>
        </Pressable>
      )}

      <View style={[authStyles.heading, compact && authStyles.compactHeading]}>
        {!compact && (
          <>
            <Image
              source={ROOMIE_WORDMARK}
              style={authStyles.wordmark}
              contentFit="contain"
              accessibilityLabel="ROOMIE"
            />

            <View style={authStyles.heroStage}>
              <View style={authStyles.heroHalo} />
              <Image
                source={ROOMIE_HERO_SCENE}
                style={authStyles.heroImage}
                contentFit="contain"
                accessibilityLabel="Roomie 3D clay house"
              />
            </View>
          </>
        )}

        {renderTitle()}

        <Text
          style={[
            typography.supporting,
            authStyles.center,
            authStyles.subtitle,
            { color: colors.textSecondary },
          ]}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

export function DemoTools({ children }: PropsWithChildren) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={authStyles.group}>
      <TextButton
        label={expanded ? 'Hide preview states' : 'Preview states'}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded && <View style={authStyles.group}>{children}</View>}
    </View>
  );
}

export function DemoNotice() {
  const { colors } = useRoomieTheme();
  return (
    <View style={authStyles.notice}>
      <StatusChip label="Demo only" tone="info" />
      <Text style={[typography.supporting, authStyles.center, { color: colors.textSecondary }]}>
        No email is sent. This preview does not create an account or sign you in.
      </Text>
    </View>
  );
}

export function DemoRequestError({ message }: { message: string }) {
  const { colors } = useRoomieTheme();
  if (!message) return null;
  return (
    <Card style={{ backgroundColor: colors.errorSurface, borderColor: colors.error }}>
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={[typography.body, { color: colors.error }]}>
        {message}
      </Text>
    </Card>
  );
}

export const authStyles = StyleSheet.create({
  screen: { maxWidth: 420, gap: spacing.xl + 4, paddingTop: spacing.xs, paddingBottom: spacing.xl + 8 },
  group: { gap: spacing.md },
  form: { gap: spacing.lg + 4, paddingHorizontal: spacing.xl, paddingVertical: spacing.xl + 4 },
  header: { gap: spacing.md + 2 },
  backPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.xs + 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    shadowColor: '#8B7355',
    shadowOpacity: 0.09,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  backText: {
    fontWeight: '700',
  },
  wordmark: {
    width: 162,
    height: 42,
    marginBottom: spacing.sm,
  },
  heading: { alignItems: 'center', gap: spacing.sm + 2 },
  compactHeading: { marginTop: spacing.md + 4 },
  heroStage: {
    width: 146,
    height: 146,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.xs + 2,
  },
  heroHalo: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 63,
    backgroundColor: '#F9EFDA',
  },
  heroImage: {
    width: 142,
    height: 142,
  },
  headingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  highlightWrap: {
    position: 'relative',
    justifyContent: 'flex-end',
  },
  highlightBar: {
    position: 'absolute',
    left: -3,
    right: -3,
    bottom: 3,
    height: 9,
    borderRadius: radii.pill,
    backgroundColor: '#FBE08A',
  },
  title: {
    fontSize: 27,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    maxWidth: 280,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
  center: { textAlign: 'center', maxWidth: '100%' },
  notice: { alignItems: 'center', gap: spacing.sm },
});
