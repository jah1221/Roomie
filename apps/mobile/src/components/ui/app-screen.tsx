import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { layout, spacing, useRoomieTheme } from '@/theme';

let webTransitionStylesInjected = false;
function ensureWebPageTransitionKeyframes() {
  if (Platform.OS !== 'web' || webTransitionStylesInjected || typeof document === 'undefined') {
    return;
  }
  webTransitionStylesInjected = true;
  if (document.getElementById('roomie-page-transition-css')) return;
  const style = document.createElement('style');
  style.id = 'roomie-page-transition-css';
  style.textContent = `
    @keyframes roomiePageInA {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes roomiePageInB {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-reduced-motion: reduce) {
      @keyframes roomiePageInA {
        from { opacity: 1; transform: none; }
        to { opacity: 1; transform: none; }
      }
      @keyframes roomiePageInB {
        from { opacity: 1; transform: none; }
        to { opacity: 1; transform: none; }
      }
    }
  `;
  document.head.appendChild(style);
}

// Inject synchronously on web module load so first paint has keyframes ready (zero FOUC)
ensureWebPageTransitionKeyframes();

export type AppScreenProps = PropsWithChildren<{
  contentContainerStyle?: StyleProp<ViewStyle>;
  edges?: Edge[];
  scrollViewProps?: Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>;
  tabbed?: boolean;
  keyboardAvoiding?: boolean;
  wide?: boolean;
  transparent?: boolean;
}>;

export function AppScreen({
  children,
  contentContainerStyle,
  edges,
  scrollViewProps,
  tabbed = false,
  keyboardAvoiding = false,
  wide = false,
  transparent = false,
}: AppScreenProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const { width } = useWindowDimensions();
  const horizontalPadding = width < 390 ? spacing.lg : spacing.xxl;
  const maxContentWidth = wide ? 760 : layout.contentMaxWidth;

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    ensureWebPageTransitionKeyframes();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') {
        ensureWebPageTransitionKeyframes();
        setFocusTick((prev) => prev + 1);
        return undefined;
      }

      fadeAnim.setValue(0);
      slideAnim.setValue(18);
      let anim: Animated.CompositeAnimation | null = null;
      const frame = requestAnimationFrame(() => {
        anim = Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: 0,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]);
        anim.start();
      });
      return () => {
        cancelAnimationFrame(frame);
        anim?.stop();
      };
    }, [fadeAnim, slideAnim]),
  );

  const webAnimStyle =
    Platform.OS === 'web'
      ? ({
          animationName: focusTick % 2 === 0 ? 'roomiePageInA' : 'roomiePageInB',
          animationDuration: '320ms',
          animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          animationFillMode: 'both',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <SafeAreaView
      edges={edges}
      style={[
        styles.screen,
        { backgroundColor: transparent ? 'transparent' : colors.page },
      ]}>
      {!transparent && !isDark && (
        <>
          <View pointerEvents="none" style={[styles.topBlob, { backgroundColor: colors.blobTint }]} />
          <View pointerEvents="none" style={[styles.bottomBlob, { backgroundColor: colors.blobTint }]} />
        </>
      )}
      <KeyboardAvoidingView
        style={styles.screen}
        enabled={keyboardAvoiding && Platform.OS !== 'web'}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={!keyboardAvoiding}
          {...scrollViewProps}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: horizontalPadding,
              paddingTop: spacing.xl,
              paddingBottom: tabbed ? spacing.xxxl + spacing.lg : spacing.xxxl,
            },
          ]}>
          <Animated.View
            style={[
              styles.content,
              { maxWidth: maxContentWidth },
              Platform.OS === 'web'
                ? webAnimStyle
                : { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
              contentContainerStyle,
            ]}>
            {children}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  topBlob: {
    position: 'absolute',
    top: -110,
    left: -85,
    width: 240,
    height: 200,
    borderRadius: 120,
    backgroundColor: '#FBE7B2',
    opacity: 0.38,
    transform: [{ rotate: '-18deg' }],
  },
  bottomBlob: {
    position: 'absolute',
    bottom: -110,
    right: -80,
    width: 250,
    height: 200,
    borderRadius: 125,
    backgroundColor: '#FBE7B2',
    opacity: 0.34,
    transform: [{ rotate: '14deg' }],
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', flexGrow: 1 },
});
