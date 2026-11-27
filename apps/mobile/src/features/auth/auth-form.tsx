import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, PrimaryButton, TextField } from '@/components/ui';
import { RoomieApiError } from '@/services/api-client';
import { spacing, typography, useRoomieTheme } from '@/theme';
import { useAuth } from './auth-context';
import { validateEmail } from './auth-logic';
import { AuthHeader, DemoRequestError, authStyles } from './auth-shared';

export function EmailSignInScreen() {
  const { colors } = useRoomieTheme();
  const { state, setRememberMe, requestOtp } = useAuth();
  const [email, setEmail] = useState(state.pendingEmail);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState('');
  const input = useRef<ComponentRef<typeof TextInput>>(null);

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
        subtitle="Enter your email to sign in or create your Roomie account."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))}
      />
      <Card style={authStyles.form}>
        <TextField
          ref={input}
          label="Email address"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          onBlur={() => setTouched(true)}
          error={touched ? validateEmail(email) : undefined}
          autoComplete="email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={254}
          returnKeyType="done"
          disabled={busy}
          onSubmitEditing={() => void submit()}
        />

        <View style={[styles.rememberRow, { borderColor: colors.border }]}>
          <View style={styles.rememberText}>
            <Text style={[typography.label, { color: colors.text }]}>Remember me</Text>
            <Text style={[typography.supporting, { color: colors.textSecondary }]}>
              Stay signed in on this device until you log out.
            </Text>
          </View>
          <Switch
            value={state.rememberMe}
            onValueChange={setRememberMe}
            disabled={busy}
            accessibilityLabel="Remember me"
          />
        </View>

        <PrimaryButton
          label="Continue with Email"
          loadingLabel="Sending code..."
          loading={busy}
          onPress={() => void submit()}
        />
        <Text style={[typography.supporting, authStyles.center, { color: colors.textSecondary }]}>
          We&apos;ll send a 6-digit verification code. No password needed.
        </Text>
      </Card>
      <DemoRequestError message={requestError} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  rememberText: {
    flex: 1,
    gap: 2,
  },
});
