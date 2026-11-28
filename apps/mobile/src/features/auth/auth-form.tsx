import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, PrimaryButton } from '@/components/ui';
import { RoomieApiError } from '@/services/api-client';
import { layout, palette, radii, spacing, typography, useRoomieTheme } from '@/theme';
import { useAuth } from './auth-context';
import { validateEmail } from './auth-logic';
import { AuthHeader, DemoRequestError, authStyles } from './auth-shared';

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

export function EmailSignInScreen() {
  const { colors } = useRoomieTheme();
  const { state, setRememberMe, requestOtp } = useAuth();
  const [email, setEmail] = useState(state.pendingEmail);
  const [touched, setTouched] = useState(false);
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState('');
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const emailError = touched ? validateEmail(email) : undefined;

  const submit = async () => {
    if (busy) return;
    setTouched(true);
    if (validateEmail(email)) {
      input.current?.focus();
      return;
    }
    Keyboard.dismiss();
    setBusy(true);
    setRequestError('');
    try {
      await requestOtp(email, state.rememberMe);
      router.replace('/auth/verify');
    } catch (err) {
      setRequestError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not reach the Roomie server. Check that your API server is running.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Your home starts here."
        highlightWord="home"
        subtitle="Enter your email to sign in or create your Roomie account."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))}
      />

      <Card style={authStyles.form}>
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <View style={styles.mailSquircle}>
              <SymbolView
                name={{ ios: 'envelope.fill', android: 'mail', web: 'mail' }}
                tintColor="#9A6B16"
                size={16}
              />
            </View>
            <Text style={[typography.label, { color: colors.text }]}>Email address</Text>
          </View>

          <TextInput
            ref={input}
            accessibilityLabel="Email address"
            placeholder="you@example.com"
            placeholderTextColor={colors.textSecondary}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              setTouched(true);
            }}
            autoComplete="email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={254}
            returnKeyType="done"
            editable={!busy}
            onSubmitEditing={() => void submit()}
            style={[
              styles.input,
              focused ? webFocusedInput : webInsetInput,
              {
                color: busy ? colors.onDisabled : colors.text,
                backgroundColor: focused ? colors.card : '#F4F0E7',
                borderColor: emailError
                  ? colors.error
                  : focused
                    ? palette.yellow
                    : '#E8E2D5',
              },
            ]}
          />

          {Boolean(emailError) && (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: colors.error }]}>
              {emailError}
            </Text>
          )}
        </View>

        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: state.rememberMe, disabled: busy }}
          accessibilityLabel="Remember me"
          disabled={busy}
          onPress={() => setRememberMe(!state.rememberMe)}
          style={styles.rememberRow}>
          <View
            style={[
              styles.checkSquircle,
              {
                backgroundColor: state.rememberMe ? palette.yellow : '#EFEAE0',
              },
            ]}>
            <SymbolView
              name={{ ios: 'checkmark', android: 'check', web: 'check' }}
              tintColor={state.rememberMe ? '#FFFFFF' : '#9B9488'}
              size={14}
            />
          </View>

          <View style={styles.rememberText}>
            <Text style={[typography.label, { color: colors.text }]}>Remember me</Text>
            <Text style={[typography.caption, styles.rememberSub, { color: colors.textSecondary }]}>
              Stay signed in on this device until you log out.
            </Text>
          </View>

          <View
            style={[
              styles.toggleTrack,
              { backgroundColor: state.rememberMe ? '#F9D672' : '#E5DFD3' },
            ]}>
            <View
              style={[
                styles.toggleThumb,
                state.rememberMe ? styles.toggleThumbOn : styles.toggleThumbOff,
              ]}
            />
          </View>
        </Pressable>

        <PrimaryButton
          label="Continue with Email  →"
          loadingLabel="Sending code..."
          loading={busy}
          onPress={() => void submit()}
        />

        <View style={styles.trustRow}>
          <View style={styles.shieldCircle}>
            <SymbolView
              name={{ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' }}
              tintColor="#9A6B16"
              size={16}
            />
          </View>
          <Text style={[typography.caption, styles.trustText, { color: colors.textSecondary }]}>
            We&apos;ll send a 6-digit verification code. No password needed.
          </Text>
        </View>
      </Card>

      <DemoRequestError message={requestError} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  fieldBlock: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mailSquircle: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FDF2D6',
    borderWidth: 1,
    borderColor: '#F5E4B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    ...typography.body,
    minHeight: layout.touchTarget + 2,
    borderWidth: 1.5,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  checkSquircle: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    flex: 1,
    gap: 2,
  },
  rememberSub: {
    fontWeight: '500',
    lineHeight: 16,
  },
  toggleTrack: {
    width: 48,
    height: 28,
    borderRadius: radii.pill,
    padding: 3,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    shadowColor: '#8B7355',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },
  toggleThumbOff: {
    alignSelf: 'flex-start',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  shieldCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FDF2D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustText: {
    flex: 1,
    fontWeight: '500',
    lineHeight: 17,
  },
});
