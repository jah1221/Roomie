import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { layout, spacing, useRoomieTheme } from '@/theme';

export type AppScreenProps = PropsWithChildren<{
  contentContainerStyle?: StyleProp<ViewStyle>;
  edges?: Edge[];
  scrollViewProps?: Omit<ScrollViewProps, 'children' | 'contentContainerStyle'>;
  tabbed?: boolean;
  keyboardAvoiding?: boolean;
}>;

export function AppScreen({ children, contentContainerStyle, edges, scrollViewProps, tabbed = false, keyboardAvoiding = false }: AppScreenProps) {
  const { colors } = useRoomieTheme();
  return (
    <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: colors.page }]}>
      <KeyboardAvoidingView style={styles.screen} enabled={keyboardAvoiding && Platform.OS !== 'web'}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={!keyboardAvoiding}
        {...scrollViewProps}
        contentContainerStyle={[styles.scrollContent, { paddingTop: Platform.OS === 'web' && tabbed ? layout.webTabClearance : spacing.xxxl }]}>
        <View style={[styles.content, contentContainerStyle]}>{children}</View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', flexGrow: 1 },
});
