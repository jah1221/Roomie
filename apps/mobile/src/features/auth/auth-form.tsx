import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, TextInput } from 'react-native';

import { AppHeader, AppScreen, PrimaryButton, RoomieMark, TextButton, TextField } from '@/components/ui';
import { validateEmail } from './auth-logic';
import { DemoNotice, DemoRequestError, authStyles } from './auth-shared';
import { useDemoAuth } from './demo-auth-context';
import { useDemoSubmission } from './use-demo-submission';

export function EmailSignInScreen() {
  const { state, dispatch } = useDemoAuth();
  const [email, setEmail] = useState(state.email);
  const [touched, setTouched] = useState(false);
  const [failNext, setFailNext] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const submission = useDemoSubmission();
  const busy = submission.status === 'loading';
  const submit = async () => {
    if (busy) return;
    setTouched(true);
    if (validateEmail(email)) { input.current?.focus(); return; }
    Keyboard.dismiss();
    const success = await submission.submit(failNext);
    setFailNext(false);
    if (!success) return;
    dispatch({ type: 'start', email, now: Date.now() });
    router.replace('/auth/verify');
  };
  return (
    <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
      <AppHeader title="Your home starts here" subtitle="Sign in or get started with just your email. One less password to remember."
        onBack={() => router.replace('/')} />
      <RoomieMark size={120} />
      <DemoNotice />
      <TextField ref={input} label="Email address" value={email} onChangeText={setEmail}
        onBlur={() => setTouched(true)} error={touched ? validateEmail(email) : undefined}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
        maxLength={254} returnKeyType="done" disabled={busy} onSubmitEditing={() => void submit()} />
      <DemoRequestError message={submission.error} />
      <PrimaryButton label="Continue with email" loadingLabel="Preparing demo..." loading={busy} onPress={() => void submit()} />
      <TextButton label={failNext ? 'Use successful preview' : 'Preview a connection error'} disabled={busy}
        accessibilityState={{ selected: failNext }} onPress={() => setFailNext(!failNext)} />
    </AppScreen>
  );
}
