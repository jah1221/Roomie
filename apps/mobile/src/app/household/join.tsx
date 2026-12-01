import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, PrimaryButton } from '@/components/ui';
import { AuthHeader, authStyles } from '@/features/auth/auth-shared';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { RoomieApiError } from '@/services/api-client';
import { layout, palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const webInsetInput =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          'inset 0 2px 6px rgba(139, 115, 85, 0.08), inset 0 -1px 2px rgba(255, 255, 255, 0.9)',
        outlineStyle: 'none',
      } as object)
    : undefined;

const webFocusedInput =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 0 0 3px rgba(244, 197, 66, 0.28), inset 0 2px 4px rgba(139, 115, 85, 0.05)',
        outlineStyle: 'none',
      } as object)
    : undefined;

export default function JoinHouseholdScreen() {
  const { colors } = useRoomieTheme();
  const { joinHousehold } = useRoomieWorkspace();
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleJoin = async () => {
    if (busy) return;
    if (code.trim().length < 4) {
      setError('Enter the invite code shared by your homeowner.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await joinHousehold(code.trim().toUpperCase());
      router.replace('/(dorm)/home');
    } catch (err) {
      setError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not join dorm. Check your invite code and connection.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Join a dorm"
        highlightWord="dorm"
        subtitle="Enter the invite code from your homeowner."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/household'))}
        compact
      />

      <Card style={authStyles.form}>
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[typography.label, { color: colors.text }]}>Invite code</Text>
            <View style={styles.instantBadge}>
              <Text style={[typography.caption, styles.instantBadgeText]}>Instant Join</Text>
            </View>
          </View>

          <TextInput
            accessibilityLabel="Household invite code"
            placeholder="e.g., DORM4829"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={16}
            value={code}
            onChangeText={(text) => setCode(text.toUpperCase())}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            editable={!busy}
            returnKeyType="done"
            onSubmitEditing={() => void handleJoin()}
            style={[
              styles.input,
              focused ? webFocusedInput : webInsetInput,
              {
                color: busy ? colors.onDisabled : colors.text,
                backgroundColor: focused ? colors.card : '#F4F0E7',
                borderColor: error ? colors.error : focused ? palette.yellow : '#E8E2D5',
              },
            ]}
          />

          {Boolean(error) && (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: colors.error }]}>
              {error}
            </Text>
          )}
        </View>

        <PrimaryButton
          label="Join Dorm  →"
          loading={busy}
          loadingLabel="Joining dorm..."
          onPress={() => void handleJoin()}
        />
      </Card>

      <View style={styles.footerRow}>
        <SymbolView
          name={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }}
          tintColor="#9A6B16"
          size={15}
        />
        <Text style={[typography.caption, styles.footerText, { color: colors.textSecondary }]}>
          No approval wait — join right away and scan your class schedule.
        </Text>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  fieldBlock: {
    gap: spacing.sm + 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  instantBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: '#EFE6FC',
  },
  instantBadgeText: {
    color: '#5B21B6',
    fontWeight: '700',
  },
  input: {
    ...typography.body,
    minHeight: layout.touchTarget + 4,
    borderWidth: 1.5,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    letterSpacing: 2.5,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
  footerText: {
    fontWeight: '500',
    lineHeight: 18,
    textAlign: 'center',
  },
});
