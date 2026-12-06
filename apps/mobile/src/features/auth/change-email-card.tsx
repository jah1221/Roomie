import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SecondaryButton, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { validateEmail } from '@/features/auth/auth-logic';
import { spacing, typography, useRoomieTheme } from '@/theme';

export function ChangeEmailCard() {
  const { colors } = useRoomieTheme();
  const { state, requestEmailChange, confirmEmailChange } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'verify'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reset = () => {
    setExpanded(false);
    setNewEmail('');
    setCode('');
    setStep('email');
    setError('');
  };

  const handleSendCode = async () => {
    if (busy) return;
    const validationErr = validateEmail(newEmail);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await requestEmailChange(newEmail);
      setStep('verify');
      setNotice(`Verification code sent to ${newEmail.trim().toLowerCase()} (expires in 3 minutes).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (busy) return;
    const digits = code.replace(/[^0-9]/g, '');
    if (digits.length !== 6) {
      setError('Enter the 6-digit verification code sent to your new email.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const updated = await confirmEmailChange(newEmail, digits);
      reset();
      setNotice(`Email updated to ${updated.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Text style={[typography.heading, { color: colors.text }]}>Email / Gmail</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
            {state.user?.email ?? 'Not set'}
          </Text>
        </View>
        <SecondaryButton
          label={expanded ? 'Cancel' : 'Change'}
          size="sm"
          onPress={() => {
            if (expanded) {
              reset();
            } else {
              setNotice('');
              setError('');
              setExpanded(true);
            }
          }}
        />
      </View>

      {Boolean(notice) && (
        <Text style={[typography.caption, { color: colors.warningText, fontWeight: '600' }]}>
          {notice}
        </Text>
      )}

      {expanded && (
        <View style={styles.form}>
          {step === 'email' ? (
            <>
              <TextField
                label="New Gmail / Email"
                placeholder="new.email@gmail.com"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                value={newEmail}
                onChangeText={(text) => {
                  setNewEmail(text);
                  setError('');
                }}
              />
              <PrimaryButton
                label="Send Verification Code"
                size="sm"
                loading={busy}
                loadingLabel="Sending..."
                onPress={() => void handleSendCode()}
              />
            </>
          ) : (
            <>
              <TextField
                label="6-Digit Verification Code"
                placeholder="123456"
                keyboardType="number-pad"
                maxLength={6}
                value={code}
                onChangeText={(text) => {
                  setCode(text.replace(/[^0-9]/g, '').slice(0, 6));
                  setError('');
                }}
              />
              <View style={styles.row}>
                <PrimaryButton
                  label="Verify & Update"
                  size="sm"
                  style={styles.flex}
                  loading={busy}
                  loadingLabel="Verifying..."
                  onPress={() => void handleConfirm()}
                />
                <SecondaryButton
                  label="Back"
                  size="sm"
                  disabled={busy}
                  onPress={() => {
                    setStep('email');
                    setCode('');
                    setError('');
                  }}
                />
              </View>
            </>
          )}
          {Boolean(error) && (
            <Text style={[typography.caption, { color: colors.error, fontWeight: '600' }]}>
              {error}
            </Text>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.xl },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  flex: { flex: 1, gap: 2 },
  form: { gap: spacing.sm + 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
