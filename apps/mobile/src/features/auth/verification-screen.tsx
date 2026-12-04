import { Redirect, router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, AppState, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, SecondaryButton } from '@/components/ui';
import { RoomieApiError } from '@/services/api-client';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';
import { useAuth } from './auth-context';
import { secondsUntil } from './auth-logic';
import { AuthHeader, DemoRequestError, authStyles } from './auth-shared';
import { OtpInput } from './otp-input';

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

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
  const expiresIn = secondsUntil(state.expiresAt, now);
  const expired = state.expiresAt > 0 && now >= state.expiresAt;
  const isExpiringSoon = !expired && expiresIn > 0 && expiresIn <= 30;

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
        setResendError('');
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
    if (
      busy ||
      expired ||
      verificationLock.current ||
      lastAttempt.current === candidate ||
      candidate.length !== 6
    ) {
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
    if (busy || verificationLock.current || (!expired && Date.now() < state.resendAt)) return;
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
          disabled={busy || expired}
          onChange={(value) => {
            if (verificationLock.current || expired) return;
            setCode(value);
            setError('');
            setNotice('');
            if (value.length < 6) lastAttempt.current = '';
            else void verify(value);
          }}
        />
        {state.expiresAt > 0 && (
          <View
            accessibilityRole={expired ? 'alert' : 'text'}
            accessibilityLiveRegion={expired ? 'polite' : 'none'}
            style={[
              styles.timerPill,
              expired
                ? styles.timerPillExpired
                : isExpiringSoon
                  ? styles.timerPillWarning
                  : styles.timerPillActive,
            ]}>
            <SymbolView
              name={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }}
              tintColor={expired ? '#B42318' : isExpiringSoon ? '#9A3412' : '#7A5400'}
              size={14}
            />
            <Text
              style={[
                typography.caption,
                styles.timerText,
                {
                  color: expired ? '#B42318' : isExpiringSoon ? '#9A3412' : '#7A5400',
                },
              ]}>
              {expired
                ? 'Code expired — request a new code below'
                : `Code expires in ${formatCountdown(expiresIn)}`}
            </Text>
          </View>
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
        <View style={styles.resendSlot}>
          {remaining > 0 && !expired ? (
            <Text
              style={[
                typography.caption,
                styles.resendHint,
                { color: colors.textSecondary },
              ]}>
              Didn&apos;t receive the email? You can request a new code shortly.
            </Text>
          ) : (
            <SecondaryButton
              label="Resend code"
              loading={resending}
              loadingLabel="Sending..."
              onPress={() => void resend()}
            />
          )}
        </View>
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

const styles = StyleSheet.create({
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  timerPillActive: {
    backgroundColor: '#FFF9E6',
    borderColor: '#F3E3B3',
  },
  timerPillWarning: {
    backgroundColor: '#FFEDD5',
    borderColor: '#FBD3A7',
  },
  timerPillExpired: {
    backgroundColor: '#FEECE9',
    borderColor: '#F5C2B8',
  },
  timerText: {
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  resendSlot: {
    minHeight: 48,
    justifyContent: 'center',
  },
  resendHint: {
    textAlign: 'center',
    fontWeight: '500',
    paddingVertical: spacing.xs,
  },
});
