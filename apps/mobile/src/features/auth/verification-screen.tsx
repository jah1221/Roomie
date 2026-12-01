import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, AppState, Keyboard, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, SecondaryButton } from '@/components/ui';
import { RoomieApiError } from '@/services/api-client';
import { typography, useRoomieTheme } from '@/theme';
import { useAuth } from './auth-context';
import { secondsUntil } from './auth-logic';
import { AuthHeader, DemoRequestError, authStyles } from './auth-shared';
import { OtpInput } from './otp-input';

export function VerificationScreen() {
  const { colors } = useRoomieTheme();
  const { state, requestOtp, verifyOtp, editEmail } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState('');
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const verificationLock = useRef(false);
  const lastAttempt = useRef('');
  const busy = verifying || resending;
  const remaining = secondsUntil(state.resendAt, now);
  const expired = state.expiresAt > 0 && now >= state.expiresAt;

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 1000);
      const subscription = AppState.addEventListener('change', () => setNow(Date.now()));
      return () => {
        clearInterval(timer);
        subscription.remove();
        setCode('');
        setError('');
        setNotice('');
        lastAttempt.current = '';
        verificationLock.current = false;
      };
    }, []),
  );

  if (!state.pendingEmail) return <Redirect href="/auth/sign-in" />;

  const handleEdit = () => {
    editEmail();
    router.replace('/auth/sign-in');
  };

  const verify = async (candidate: string) => {
    if (busy || verificationLock.current || lastAttempt.current === candidate || candidate.length !== 6) {
      return;
    }
    verificationLock.current = true;
    lastAttempt.current = candidate;
    setVerifying(true);
    setError('');
    try {
      const user = await verifyOtp(candidate);
      Keyboard.dismiss();
      if (user.profileCompleted) {
        router.replace('/');
      } else {
        router.replace('/auth/profile');
      }
    } catch (err) {
      setError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not verify code. Please check your connection and try again.',
      );
      input.current?.focus();
    } finally {
      setVerifying(false);
      verificationLock.current = false;
    }
  };

  const resend = async () => {
    if (busy || verificationLock.current || Date.now() < state.resendAt) return;
    setNotice('');
    setResendError('');
    setResending(true);
    try {
      await requestOtp(state.pendingEmail);
      setNow(Date.now());
      setCode('');
      setError('');
      lastAttempt.current = '';
      setNotice('A new 6-digit verification code has been sent.');
      input.current?.focus();
    } catch (err) {
      setResendError(
        err instanceof RoomieApiError ? err.message : 'Could not resend verification code.',
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Check your email"
        highlightWord="email"
        subtitle={`Enter the 6-digit code sent to ${state.pendingEmail}.`}
        onBack={handleEdit}
        backLabel="Edit email"
        compact
      />
      <Card style={authStyles.form}>
        <OtpInput
          inputRef={input}
          value={code}
          error={error}
          disabled={busy}
          onChange={(value) => {
            if (verificationLock.current) return;
            setCode(value);
            setError('');
            setNotice('');
            if (value.length < 6) lastAttempt.current = '';
            else void verify(value);
          }}
        />
        {expired && !error && (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[typography.body, { color: colors.error }]}>
            This code has expired. Request a new code below.
          </Text>
        )}
        {verifying && (
          <View style={authStyles.notice} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.text} accessible={false} />
            <Text style={[typography.supporting, { color: colors.textSecondary }]}>
              Verifying code...
            </Text>
          </View>
        )}
      </Card>
      <View style={authStyles.group}>
        <SecondaryButton
          label={remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code'}
          loading={resending}
          loadingLabel="Sending..."
          disabled={remaining > 0}
          onPress={() => void resend()}
        />
        {Boolean(notice) && (
          <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
            {notice}
          </Text>
        )}
      </View>
      <DemoRequestError message={resendError} />
    </AppScreen>
  );
}
