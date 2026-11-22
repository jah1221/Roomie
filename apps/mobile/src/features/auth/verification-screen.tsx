import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { AppState, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, AppScreen, Card, PrimaryButton, SecondaryButton, TextButton, TextField } from '@/components/ui';
import { spacing, typography, useRoomieTheme } from '@/theme';
import { DEMO_CODE, demoCodeError, secondsUntil } from './auth-logic';
import { DemoNotice, DemoRequestError, authStyles } from './auth-shared';
import { useDemoAuth } from './demo-auth-context';
import { useDemoSubmission } from './use-demo-submission';

export function VerificationScreen() {
  const { colors } = useRoomieTheme();
  const { state, dispatch } = useDemoAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now);
  const [failNext, setFailNext] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const submission = useDemoSubmission();
  const busy = submission.status === 'loading';
  const remaining = secondsUntil(state.resendAt, now);
  const expired = now >= state.expiresAt;

  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', () => setNow(Date.now()));
    return () => { clearInterval(timer); subscription.remove(); setCode(''); setError(''); setNotice(''); };
  }, []));

  if (!state.email || state.stage === 'email') return <Redirect href="/auth/sign-in" />;
  if (state.stage === 'profile') return <Redirect href="/auth/profile" />;
  if (state.stage === 'complete') return <Redirect href="/auth/complete" />;

  const edit = () => { dispatch({ type: 'edit' }); router.replace('/auth/sign-in'); };
  const verify = () => {
    if (busy) return;
    const time = Date.now();
    const message = demoCodeError(code, state.expiresAt, time);
    setError(message ?? '');
    if (message) { input.current?.focus(); return; }
    Keyboard.dismiss();
    dispatch({ type: 'verify', code, now: time });
    router.replace('/auth/profile');
  };
  const resend = async () => {
    if (busy || Date.now() < state.resendAt) return;
    setNotice('');
    const success = await submission.submit(failNext);
    setFailNext(false);
    if (!success) return;
    const time = Date.now();
    dispatch({ type: 'resend', now: time });
    setNow(time); setCode(''); setError('');
    setNotice('Demo code refreshed. No email was sent. Use 123456 again.');
    input.current?.focus();
  };
  return <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
    <AppHeader title="A little check-in" subtitle={`Preview email verification for ${state.email}.`}
      onBack={edit} backLabel="Edit email" />
    <DemoNotice />
    <Card style={authStyles.group}>
      <Text style={[typography.label, { color: colors.text }]}>Demo code: {DEMO_CODE}</Text>
      <Text style={[typography.supporting, { color: colors.textSecondary }]}>
        This fixed example only advances the preview. It cannot verify a real email address. Demo codes expire after five minutes.
      </Text>
    </Card>
    <TextField ref={input} label="Six-digit demo code" value={code}
      onChangeText={(value) => { setCode(value.replace(/[^0-9]/g, '').slice(0, 6)); setError(''); setNotice(''); }}
      error={error} hint="Type or paste all six digits. Example: 123456."
      inputMode="numeric" keyboardType="number-pad" autoComplete="off" autoCorrect={false}
      autoCapitalize="none" returnKeyType="done" onSubmitEditing={verify} disabled={busy}
      style={styles.code} />
    {expired && !error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={[typography.body, { color: colors.error }]}>This demo code has expired. Request another demo code below.</Text>}
    <PrimaryButton label="Verify demo code" onPress={verify} disabled={busy} />
    <View style={authStyles.group}>
      <SecondaryButton label={remaining > 0 ? `Resend demo code in ${remaining}s` : 'Resend demo code'}
        loading={busy} loadingLabel="Refreshing demo..." disabled={remaining > 0} onPress={() => void resend()} />
      <Text style={[typography.supporting, { color: colors.textSecondary }]}>Resend becomes available after 30 seconds.</Text>
      {Boolean(notice) && <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>{notice}</Text>}
    </View>
    <DemoRequestError message={submission.error} />
    <View style={authStyles.group}>
      <TextButton label="Preview expired code" disabled={busy || expired} onPress={() => {
        dispatch({ type: 'expire' }); setNow(Date.now()); setError(''); setNotice('');
      }} />
      <TextButton label={failNext ? 'Use successful resend' : 'Preview a resend error'} disabled={busy}
        accessibilityState={{ selected: failNext }} onPress={() => setFailNext(!failNext)} />
    </View>
  </AppScreen>;
}

const styles = StyleSheet.create({
  code: { ...typography.title, letterSpacing: 6, textAlign: 'center', paddingHorizontal: spacing.sm },
});
