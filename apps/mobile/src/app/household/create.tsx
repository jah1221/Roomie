import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppScreen,
  Card,
  PrimaryButton,
  TextField,
} from '@/components/ui';
import { AuthHeader, authStyles } from '@/features/auth/auth-shared';
import {
  MOBILE_CLEANING_PRESETS,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { RoomieApiError } from '@/services/api-client';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function CreateHouseholdScreen() {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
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
    <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Create household"
        highlightWord="household"
        subtitle="Name your unit and pick the shared cleaning chores."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/household'))}
        compact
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

        <View style={[styles.section, { borderColor: colors.border }]}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: adminParticipates }}
            onPress={() => setAdminParticipates((prev) => !prev)}
            style={({ pressed }) => [
              styles.checkboxRow,
              {
                borderColor: adminParticipates ? colors.primary : colors.border,
                backgroundColor: adminParticipates
                  ? isDark
                    ? colors.card
                    : '#FFFBF0'
                  : isDark
                    ? colors.pillBg
                    : '#FAF8F3',
              },
              pressed && styles.pressed,
            ]}>
            <View
              style={[
                styles.checkboxBox,
                {
                  borderColor: adminParticipates ? colors.primary : colors.border,
                  backgroundColor: adminParticipates ? colors.primary : colors.card,
                },
              ]}>
              {adminParticipates && (
                <Text style={[styles.checkMark, { color: palette.charcoal }]}>✓</Text>
              )}
            </View>
            <View style={styles.checkboxTextCol}>
              <Text style={[typography.label, { color: colors.text }]}>
                Yes — I live inside this unit
              </Text>
              <Text style={[typography.caption, styles.helperText, { color: colors.textSecondary }]}>
                {adminParticipates
                  ? 'You will join the shared cleaning rotation and fairness chart.'
                  : 'Leave unchecked for Manage Only (monitor proofs & share invite code without being assigned chores).'}
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={[styles.section, { borderColor: colors.border }]}>
          <View style={styles.choreHeader}>
            <Text style={[typography.label, { color: colors.text }]}>
              Shared cleaning chores
            </Text>
            <View
              style={[
                styles.countBadge,
                { backgroundColor: isDark ? colors.warningBg : '#FCEBC2' },
              ]}>
              <Text
                style={[
                  typography.caption,
                  styles.countBadgeText,
                  { color: isDark ? colors.warningText : '#8A5D0F' },
                ]}>
                {selectedPresets.length} selected
              </Text>
            </View>
          </View>

          <View style={styles.presetGrid}>
            {MOBILE_CLEANING_PRESETS.map((preset) => {
              const selected = selectedPresets.includes(preset.key);
              const isDaily = preset.recurrence === 'DAILY';
              return (
                <Pressable
                  key={preset.key}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  onPress={() => togglePreset(preset.key)}
                  style={({ pressed }) => [
                    styles.presetTile,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected
                        ? isDark
                          ? colors.card
                          : '#FFFBF0'
                        : isDark
                          ? colors.pillBg
                          : '#FAF8F3',
                    },
                    pressed && styles.pressed,
                  ]}>
                  <View style={styles.tileTopRow}>
                    <View
                      style={[
                        styles.freqBadge,
                        isDark
                          ? {
                              backgroundColor: isDaily ? '#2F2640' : '#1E3328',
                            }
                          : isDaily
                            ? styles.dailyBadge
                            : styles.weeklyBadge,
                      ]}>
                      <Text
                        style={[
                          styles.freqText,
                          isDark
                            ? { color: isDaily ? '#D8B4FE' : '#86EFAC' }
                            : isDaily
                              ? styles.dailyText
                              : styles.weeklyText,
                        ]}>
                        {isDaily ? 'Daily' : 'Weekly'} • {preset.points}pt
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkDot,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primary : colors.card,
                        },
                      ]}>
                      {selected && <Text style={styles.checkMark}>✓</Text>}
                    </View>
                  </View>

                  <Text
                    style={[typography.caption, styles.tileTitle, { color: colors.text }]}
                    numberOfLines={2}>
                    {preset.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <PrimaryButton
          label="Create Dorm & Continue  →"
          loading={busy}
          loadingLabel="Creating dorm..."
          onPress={() => void handleCreate()}
        />
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl + 2,
  },
  section: {
    gap: spacing.sm + 2,
    paddingTop: spacing.md + 2,
    borderTopWidth: 1,
  },
  helperText: {
    lineHeight: 18,
    fontWeight: '500',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1.5,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxTextCol: {
    flex: 1,
    gap: 4,
  },
  choreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: '#FCEBC2',
  },
  countBadgeText: {
    color: '#8A5D0F',
    fontWeight: '700',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  presetTile: {
    flexBasis: '48%',
    flexGrow: 1,
    gap: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  tileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  freqBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  dailyBadge: {
    backgroundColor: '#EFE6FC',
  },
  weeklyBadge: {
    backgroundColor: '#DCF5E8',
  },
  freqText: {
    fontSize: 10,
    fontWeight: '700',
  },
  dailyText: {
    color: '#5B21B6',
  },
  weeklyText: {
    color: '#166534',
  },
  checkDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#D6CFC0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDotSelected: {
    borderColor: palette.yellow,
    backgroundColor: palette.yellow,
  },
  checkMark: {
    color: palette.charcoal,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  tileTitle: {
    fontWeight: '700',
    lineHeight: 17,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
