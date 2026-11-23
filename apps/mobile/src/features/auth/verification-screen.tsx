import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, AppState, Keyboard, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, SecondaryButton, TextButton } from '@/components/ui';
import { typography, useRoomieTheme } from '@/theme';
import { DEMO_CODE, demoCodeError, secondsUntil } from './auth-logic';
import { AuthHeader, DemoNotice, DemoRequestError, DemoTools, authStyles } from './auth-shared';
import { useDemoAuth } from './demo-auth-context';
import { useDemoSubmission } from './use-demo-submission';
import { OtpInput } from './otp-input';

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
  const verification = useDemoSubmission();
  const verificationLock = useRef(false);
  const lastAttempt = useRef('');
  const busy = submission.status === 'loading' || verification.status === 'loading';
  const remaining = secondsUntil(state.resendAt, now);
  const expired = now >= state.expiresAt;

  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', () => setNow(Date.now()));
    return () => {
      clearInterval(timer); subscription.remove(); setCode(''); setError(''); setNotice('');
      lastAttempt.current = ''; verificationLock.current = false;
    };
  }, []));

  if (!state.email || state.stage === 'email') return <Redirect href="/auth/sign-in" />;
  if (state.stage === 'profile') return <Redirect href="/auth/profile" />;
  if (state.stage === 'complete') return <Redirect href="/auth/complete" />;

  const edit = () => { dispatch({ type: 'edit' }); router.replace('/auth/sign-in'); };
  const verify = async (candidate: string) => {
    if (busy || verificationLock.current || lastAttempt.current === candidate || candidate.length !== 6) return;
    verificationLock.current = true;
    lastAttempt.current = candidate;
    try {
      if (!await verification.submit(false)) return;
      const time = Date.now();
      const message = demoCodeError(candidate, state.expiresAt, time);
      setError(message ?? '');
      if (message) { input.current?.focus(); return; }
      Keyboard.dismiss();
      dispatch({ type: 'verify', code: candidate, now: time });
      router.replace('/auth/profile');
    } finally { verificationLock.current = false; }
  };
  const resend = async () => {
    if (busy || verificationLock.current || Date.now() < state.resendAt) return;
    setNotice('');
    const success = await submission.submit(failNext);
    setFailNext(false);
    if (!success) return;
    const time = Date.now();
    dispatch({ type: 'resend', now: time });
    setNow(time); setCode(''); setError('');
    lastAttempt.current = '';
    setNotice('Demo code refreshed. No email was sent. Use 123456 again.');
    input.current?.focus();
  };
  return <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
    <AuthHeader title="A little check-in" subtitle={`Preview email verification for ${state.email}.`}
      onBack={edit} backLabel="Edit email" />
    <Card style={authStyles.form}>
      <Text style={[typography.label, { color: colors.text }]}>Demo code: {DEMO_CODE}</Text>
      <Text style={[typography.supporting, { color: colors.textSecondary }]}>
        This fixed example only advances the preview. It cannot verify a real email address. Demo codes expire after five minutes.
      </Text>
      <OtpInput inputRef={input} value={code} error={error || verification.error} disabled={busy}
        onChange={(value) => {
          if (verificationLock.current) return;
          setCode(value); setError(''); setNotice('');
          if (value.length < 6) lastAttempt.current = '';
          else void verify(value);
        }} />
      {expired && !error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[typography.body, { color: colors.error }]}>This demo code has expired. Request another demo code below.</Text>}
      {verification.status === 'loading' && <View style={authStyles.notice} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.text} accessible={false} />
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>Checking demo code...</Text>
      </View>}
    </Card>
    <View style={authStyles.group}>
      <SecondaryButton label={remaining > 0 ? `Resend demo code in ${remaining}s` : 'Resend demo code'}
        loading={busy} loadingLabel="Refreshing demo..." disabled={remaining > 0} onPress={() => void resend()} />
      <Text style={[typography.supporting, { color: colors.textSecondary }]}>Resend becomes available after 30 seconds.</Text>
      {Boolean(notice) && <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>{notice}</Text>}
    </View>
    <DemoRequestError message={submission.error} />
    <DemoNotice />
    <DemoTools>
      <TextButton label="Preview expired code" disabled={busy || expired} onPress={() => {
        dispatch({ type: 'expire' }); setNow(Date.now()); setError(''); setNotice('');
      }} />
      <TextButton label={failNext ? 'Use successful resend' : 'Preview a resend error'} disabled={busy}
        accessibilityState={{ selected: failNext }} onPress={() => setFailNext(!failNext)} />
    </DemoTools>
  </AppScreen>;
}
