import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AppHeader, AppScreen, Card, PrimaryButton, TextField } from '@/components/ui';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { RoomieApiError } from '@/services/api-client';
import { spacing, typography, useRoomieTheme } from '@/theme';

export default function JoinHouseholdScreen() {
  const { colors } = useRoomieTheme();
  const { joinHousehold } = useRoomieWorkspace();
  const [code, setCode] = useState('');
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
      router.replace('/household/pending');
    } catch (err) {
      setError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not send join request. Check your invite code and connection.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={styles.container}>
      <AppHeader
        title="Join a dorm"
        subtitle="Enter the invite code from your homeowner to request access."
        onBack={() => router.back()}
      />

      <Card style={styles.card}>
        <TextField
          label="Household invite code"
          placeholder="e.g., DORM4829"
          autoCapitalize="characters"
          value={code}
          onChangeText={setCode}
          error={error || undefined}
          disabled={busy}
          hint="Your homeowner will approve your request before private dorm schedules appear."
        />
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Once approved, you can upload your class schedule photo for AI analysis and review your
          weekly cleaning chores.
        </Text>
        <PrimaryButton
          label="Send Join Request"
          loading={busy}
          loadingLabel="Sending request..."
          onPress={() => void handleJoin()}
        />
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  card: { gap: spacing.md },
});
