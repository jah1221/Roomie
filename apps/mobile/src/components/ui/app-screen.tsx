import type { PropsWithChildren } from 'react';
import {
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
  const { colors } = useRoomieTheme();
  const { width } = useWindowDimensions();
  const horizontalPadding = width < 390 ? spacing.lg : spacing.xxl;
  const maxContentWidth = wide ? 760 : layout.contentMaxWidth;

  return (
    <SafeAreaView
      edges={edges}
      style={[
        styles.screen,
        { backgroundColor: transparent ? 'transparent' : colors.page },
      ]}>
      {!transparent && (
        <>
          <View pointerEvents="none" style={styles.topBlob} />
          <View pointerEvents="none" style={styles.bottomBlob} />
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
          <View style={[styles.content, { maxWidth: maxContentWidth }, contentContainerStyle]}>
            {children}
          </View>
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
