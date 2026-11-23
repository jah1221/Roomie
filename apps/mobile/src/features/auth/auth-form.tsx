import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Text, TextInput } from 'react-native';

import { AppScreen, Card, PrimaryButton, TextButton, TextField } from '@/components/ui';
import { typography, useRoomieTheme } from '@/theme';
import { validateEmail } from './auth-logic';
import { AuthHeader, DemoNotice, DemoRequestError, DemoTools, authStyles } from './auth-shared';
import { useDemoAuth } from './demo-auth-context';
import { useDemoSubmission } from './use-demo-submission';

export function EmailSignInScreen() {
  const { colors } = useRoomieTheme();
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
      <AuthHeader title="Your home starts here." subtitle="Enter your email to get started or pick up where you left off."
        onBack={() => router.canGoBack() ? router.back() : router.replace('/onboarding')} />
      <Card style={authStyles.form}>
        <TextField ref={input} label="Email address" placeholder="you@example.com" value={email} onChangeText={setEmail}
          onBlur={() => setTouched(true)} error={touched ? validateEmail(email) : undefined}
          autoComplete="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
          maxLength={254} returnKeyType="done" disabled={busy} onSubmitEditing={() => void submit()} />
        <PrimaryButton label="Continue with Email" loadingLabel="Preparing demo..." loading={busy} onPress={() => void submit()} />
        <Text style={[typography.supporting, authStyles.center, { color: colors.textSecondary }]}>
          No password needed.
        </Text>
      </Card>
      <DemoRequestError message={submission.error} />
      <DemoNotice />
      <DemoTools>
        <TextButton label={failNext ? 'Use successful preview' : 'Preview a connection error'} disabled={busy}
          accessibilityState={{ selected: failNext }} onPress={() => setFailNext(!failNext)} />
      </DemoTools>
    </AppScreen>
  );
}
