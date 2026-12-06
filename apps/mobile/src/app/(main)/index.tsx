import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen, PrimaryButton } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

const ROOMIE_WORDMARK = require('../../../assets/images/roomie-wordmark-3d.png');
const ROOMIE_HERO_SCENE = require('../../../assets/images/roomie-house-scene-3d.png');

type SymbolName = ComponentProps<typeof SymbolView>['name'];

const VALUE_PILLARS: ReadonlyArray<{
  key: string;
  label: string;
  icon: SymbolName;
}> = [
  {
    key: 'fair',
    label: 'Fair\nDistribution',
    icon: { ios: 'scale.3d', android: 'balance', web: 'balance' },
  },
  {
    key: 'smart',
    label: 'Smart\nScheduling',
    icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  },
  {
    key: 'team',
    label: 'Better\nTeamwork',
    icon: { ios: 'person.3.fill', android: 'groups', web: 'groups' },
  },
];

const webSquircleClay =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.10), inset 0 2px 3px rgba(255, 255, 255, 0.9), inset 0 -2px 4px rgba(212, 168, 60, 0.14)',
      } as object)
    : undefined;

export default function HomeScreen() {
  const { colors } = useRoomieTheme();
  const { isAuthenticated, state: authState, editEmail } = useAuth();
  const { complete: completeOnboarding } = useOnboarding();
  const { household, isHomeowner, hydrated: workspaceHydrated } = useRoomieWorkspace();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Launch choreography: starts with ONLY the house dead-center, then glides up to reveal the rest.
  const [reduceMotion, setReduceMotion] = useState(false);
  const heroProgress = useRef(new Animated.Value(0)).current;
  const wordmarkReveal = useRef(new Animated.Value(0)).current;
  const contentReveal = useRef(new Animated.Value(0)).current;
  const actionsReveal = useRef(new Animated.Value(0)).current;
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  const readyToShowWelcome = !authState.hydrating && !isAuthenticated;

  useEffect(() => {
    if (!readyToShowWelcome) return;
    if (hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    if (reduceMotion) {
      heroProgress.setValue(1);
      wordmarkReveal.setValue(1);
      contentReveal.setValue(1);
      actionsReveal.setValue(1);
      return;
    }

    const useNative = Platform.OS !== 'web';
    const smoothOut = Easing.bezier(0.22, 1, 0.36, 1);
    const sequence = Animated.sequence([
      // Brief breath showing only the centered clay home
      Animated.delay(360),
      // Buttery spring glide upward + silky overlapping reveals
      Animated.parallel([
        Animated.spring(heroProgress, {
          toValue: 1,
          tension: 26,
          friction: 9,
          useNativeDriver: useNative,
        }),
        Animated.sequence([
          Animated.delay(160),
          Animated.timing(wordmarkReveal, {
            toValue: 1,
            duration: 560,
            easing: smoothOut,
            useNativeDriver: useNative,
          }),
        ]),
        Animated.sequence([
          Animated.delay(240),
          Animated.timing(contentReveal, {
            toValue: 1,
            duration: 600,
            easing: smoothOut,
            useNativeDriver: useNative,
          }),
        ]),
        Animated.sequence([
          Animated.delay(360),
          Animated.timing(actionsReveal, {
            toValue: 1,
            duration: 580,
            easing: smoothOut,
            useNativeDriver: useNative,
          }),
        ]),
      ]),
    ]);

    sequence.start();
    return () => sequence.stop();
  }, [readyToShowWelcome, reduceMotion, heroProgress, wordmarkReveal, contentReveal, actionsReveal]);

  if (authState.hydrating || (isAuthenticated && !workspaceHydrated)) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: colors.page }]}>
        <View style={styles.loadingHalo} />
        <Image
          source={ROOMIE_HERO_SCENE}
          style={styles.loadingHouse}
          contentFit="contain"
          accessibilityLabel="Loading Roomie"
        />
        <ActivityIndicator size="small" color={colors.textSecondary} style={styles.loadingSpinner} />
      </View>
    );
  }

  if (isAuthenticated) {
    if (!authState.user?.profileCompleted) return <Redirect href="/auth/profile" />;
    if (isHomeowner) return <Redirect href="/(owner)/units" />;
    if (household?.membershipStatus === 'ACTIVE') return <Redirect href="/(dorm)/home" />;
    if (household?.membershipStatus === 'PENDING') return <Redirect href="/household/pending" />;
    return <Redirect href="/household" />;
  }

  const availableWidth = Math.max(0, width - insets.left - insets.right - spacing.xxl * 2);
  const availableHeight = height - insets.top - insets.bottom;
  const compact = availableWidth < 340 || availableHeight < 710;
  const wordmarkWidth = Math.min(235, availableWidth * 0.72);
  const wordmarkHeight = Math.round(wordmarkWidth * 0.26);
  const heroSize = Math.min(255, availableWidth * 0.78, Math.max(155, availableHeight * 0.31));
  const haloSize = Math.round(heroSize * 0.86);

  // Offset puts the house dead-center at progress=0, then smoothly glides up to 0 at progress=1
  const centerOffset = Math.round(Math.min(180, Math.max(105, availableHeight * 0.19)));

  const heroTranslateY = heroProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [centerOffset, 0],
  });
  const heroScale = heroProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1.05, 1],
  });

  const wordmarkTranslateY = wordmarkReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 0],
  });
  const contentTranslateY = contentReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });
  const actionsTranslateY = actionsReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  return (
    <View style={[styles.root, { backgroundColor: colors.page }]}>
      {/* Soft organic corner shapes fade in smoothly with the rest of the screen */}
      <Animated.View
        pointerEvents="none"
        style={[styles.topBlob, { opacity: wordmarkReveal.interpolate({ inputRange: [0, 1], outputRange: [0, 0.65] }) }]}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.bottomBlob, { opacity: actionsReveal.interpolate({ inputRange: [0, 1], outputRange: [0, 0.65] }) }]}
      />

      <AppScreen transparent contentContainerStyle={[styles.content, compact && styles.compactContent]}>
        <View style={styles.topGroup}>
          <Animated.View
            style={{
              opacity: wordmarkReveal,
              transform: [{ translateY: wordmarkTranslateY }],
            }}>
            <Image
              source={ROOMIE_WORDMARK}
              style={{ width: wordmarkWidth, height: wordmarkHeight }}
              contentFit="contain"
              accessibilityLabel="ROOMIE"
            />
          </Animated.View>

          <Animated.View
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.heroWrap,
              {
                height: heroSize,
                transform: [{ translateY: heroTranslateY }, { scale: heroScale }],
              },
            ]}>
            <View
              style={[
                styles.heroHalo,
                { width: haloSize, height: haloSize, borderRadius: haloSize / 2 },
              ]}
            />
            <Image
              source={ROOMIE_HERO_SCENE}
              style={{ width: heroSize, height: heroSize }}
              contentFit="contain"
              accessibilityLabel="Roomie 3D clay house with calendar, broom, and mop"
            />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.copyBlock,
            { opacity: contentReveal, transform: [{ translateY: contentTranslateY }] },
          ]}>
          <View style={styles.headingRow}>
            <Text
              accessibilityRole="header"
              style={[typography.display, styles.welcomeBase, { color: colors.text }]}>
              Welcome to{' '}
            </Text>
            <View style={styles.accentWordWrap}>
              <View style={styles.accentUnderline} />
              <Text style={[typography.display, styles.welcomeAccent, { color: colors.text }]}>
                Roomie!
              </Text>
            </View>
          </View>

          <Text style={[typography.supporting, styles.subtitle, { color: colors.textSecondary }]}>
            Share chores fairly, plan around your schedules, and make living together easier.
          </Text>
        </Animated.View>

        <Animated.View
          style={[
            styles.pillarsRow,
            { opacity: contentReveal, transform: [{ translateY: contentTranslateY }] },
          ]}>
          {VALUE_PILLARS.map((pillar, index) => (
            <View key={pillar.key} style={styles.pillarSlot}>
              {index > 0 && <View style={styles.pillarDivider} />}
              <View style={styles.pillarInner}>
                <View style={[styles.iconSquircle, webSquircleClay]}>
                  <SymbolView name={pillar.icon} tintColor="#9A6B16" size={22} />
                </View>
                <Text style={[typography.caption, styles.pillarLabel, { color: colors.text }]}>
                  {pillar.label}
                </Text>
              </View>
            </View>
          ))}
        </Animated.View>

        <Animated.View
          style={[
            styles.actionsBlock,
            { opacity: actionsReveal, transform: [{ translateY: actionsTranslateY }] },
          ]}>
          <PrimaryButton
            label="Get started  →"
            style={styles.fullWidth}
            onPress={() => router.push('/onboarding')}
          />

          <View style={styles.signInRow}>
            <Text style={[typography.supporting, { color: colors.textSecondary }]}>
              Already have an account?{' '}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                completeOnboarding();
                editEmail();
                router.push('/auth/sign-in?mode=login');
              }}
              style={({ pressed }) => [pressed && styles.pressed]}>
              <Text style={[typography.supporting, styles.signInLink]}>Sign in</Text>
            </Pressable>
          </View>
        </Animated.View>
      </AppScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  topBlob: {
    position: 'absolute',
    top: -90,
    left: -75,
    width: 230,
    height: 190,
    borderRadius: 115,
    backgroundColor: '#FBE7B2',
    transform: [{ rotate: '-18deg' }],
  },
  bottomBlob: {
    position: 'absolute',
    bottom: -95,
    right: -70,
    width: 240,
    height: 195,
    borderRadius: 120,
    backgroundColor: '#FBE7B2',
    transform: [{ rotate: '14deg' }],
  },
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingHalo: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#F9EFDA',
  },
  loadingHouse: {
    width: 240,
    height: 240,
  },
  loadingSpinner: {
    position: 'absolute',
    bottom: 64,
  },
  content: {
    flex: 1,
    justifyContent: 'space-evenly',
    alignItems: 'center',
    maxWidth: 400,
    paddingTop: spacing.xxxl + spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  compactContent: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  topGroup: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroHalo: {
    position: 'absolute',
    backgroundColor: '#F9EFDA',
  },
  copyBlock: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  headingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  welcomeBase: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  accentWordWrap: {
    position: 'relative',
    justifyContent: 'flex-end',
  },
  accentUnderline: {
    position: 'absolute',
    left: -2,
    right: -2,
    bottom: 4,
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: '#FBE08A',
  },
  welcomeAccent: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: -0.2,
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 21,
  },
  pillarsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  pillarSlot: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillarDivider: {
    width: 1,
    height: 44,
    backgroundColor: '#E7DFD2',
  },
  pillarInner: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.xs,
  },
  iconSquircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FDF2D6',
    borderWidth: 1,
    borderColor: '#F6E5B8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8B7355',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  pillarLabel: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  actionsBlock: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.md,
  },
  fullWidth: { width: '100%' },
  signInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInLink: {
    color: '#8F6210',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.7,
  },
});
