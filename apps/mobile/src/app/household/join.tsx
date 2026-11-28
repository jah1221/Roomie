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
      router.replace('/(dorm)/home');
    } catch (err) {
      setError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not join dorm. Check your invite code and connection.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={styles.container}>
      <AppHeader
        title="Join a dorm"
        subtitle="Enter the invite code from your homeowner to join right away."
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
          hint="No approval wait — entering a valid invite code takes you straight into your dorm."
        />
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Right after joining, you can upload or snap a photo of your class schedule for AI analysis
          and view your shared cleaning chores.
        </Text>
        <PrimaryButton
          label="Join Dorm"
          loading={busy}
          loadingLabel="Joining dorm..."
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
