import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  PrimaryButton,
  SegmentedPills,
  StatusChip,
  TextField,
} from '@/components/ui';
import {
  MOBILE_CLEANING_PRESETS,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { RoomieApiError } from '@/services/api-client';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function CreateHouseholdScreen() {
  const { colors } = useRoomieTheme();
  const { createHousehold } = useRoomieWorkspace();

  const [name, setName] = useState('');
  const [adminParticipates, setAdminParticipates] = useState(false);
  const [selectedPresets, setSelectedPresets] = useState<string[]>([
    'take-out-trash',
    'kitchen-sink-counters',
    'clean-shared-bathroom',
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const togglePreset = (key: string) => {
    setSelectedPresets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleCreate = async () => {
    if (busy) return;
    if (name.trim().length < 2) {
      setError('Enter a household or dorm name (at least 2 characters).');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await createHousehold({
        name: name.trim(),
        adminParticipatesInChores: adminParticipates,
        presetKeys: selectedPresets,
      });
      router.replace('/(owner)/units');
    } catch (err) {
      setError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not create household. Check your API server connection.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={styles.container}>
      <AppHeader
        title="Create household"
        subtitle="Set up your dorm and choose the shared cleaning chores."
        onBack={() => router.back()}
      />

      <Card style={styles.card}>
        <TextField
          label="Dorm or household name"
          placeholder="e.g., Maple Dorm 3B"
          value={name}
          onChangeText={setName}
          error={error || undefined}
          disabled={busy}
        />

        <View style={[styles.roleSection, { borderColor: colors.border }]}>
          <Text style={[typography.label, { color: colors.text }]}>
            Are you living inside this unit?
          </Text>
          <SegmentedPills
            options={[
              { value: 'OUTSIDE', label: 'No — Manage Only' },
              { value: 'INSIDE', label: 'Yes — I Live Inside' },
            ]}
            value={adminParticipates ? 'INSIDE' : 'OUTSIDE'}
            onChange={(val) => setAdminParticipates(val === 'INSIDE')}
          />
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            {adminParticipates
              ? 'You live inside, so you will be included in the shared cleaning rotation and fairness chart.'
              : 'You manage the dorm, approve renters, and review chore completion without being assigned chores.'}
          </Text>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>
          Shared house cleaning chores
        </Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Tap the daily and weekly shared chores you want Roomie to divide fairly.
        </Text>

        {MOBILE_CLEANING_PRESETS.map((preset) => {
          const selected = selectedPresets.includes(preset.key);
          return (
            <Pressable
              key={preset.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              onPress={() => togglePreset(preset.key)}
              style={[
                styles.presetRow,
                {
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.page : colors.card,
                },
              ]}>
              <View style={styles.presetInfo}>
                <Text style={[typography.label, { color: colors.text }]}>{preset.title}</Text>
                <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                  {preset.description}
                </Text>
              </View>
              <View style={styles.presetMeta}>
                <StatusChip
                  label={preset.recurrence === 'DAILY' ? 'Daily' : 'Weekly'}
                  tone={preset.recurrence === 'DAILY' ? 'info' : 'success'}
                />
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {preset.points} pt{preset.points > 1 ? 's' : ''}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Card>

      <PrimaryButton
        label="Create Dorm & Continue"
        loading={busy}
        loadingLabel="Creating dorm..."
        onPress={() => void handleCreate()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  card: { gap: spacing.md },
  roleSection: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    borderWidth: 2,
  },
  presetInfo: { flex: 1, gap: spacing.xs },
  presetMeta: { alignItems: 'flex-end', gap: spacing.xs },
});
