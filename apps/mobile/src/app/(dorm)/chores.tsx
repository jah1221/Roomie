import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  ChoreIconBadge,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
  TextField,
} from '@/components/ui';
import {
  MOBILE_CLEANING_PRESETS,
  type MobileRecurrence,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { spacing, typography, useRoomieTheme } from '@/theme';

const FILTER_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
] as const;

const RECURRENCE_OPTIONS = [
  { value: 'DAILY', label: 'Daily (1 pt)' },
  { value: 'WEEKLY', label: 'Weekly (2 pts)' },
] as const;

export default function DormChoresScreen() {
  const { colors } = useRoomieTheme();
  const { household, addChore } = useRoomieWorkspace();
  const [filter, setFilter] = useState<'ALL' | MobileRecurrence>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customRecurrence, setCustomRecurrence] = useState<MobileRecurrence>('WEEKLY');
  const [saving, setSaving] = useState(false);

  if (!household) return null;

  const visibleChores = household.chores.filter((c) =>
    filter === 'ALL' ? true : c.recurrence === filter,
  );
  const remainingPresets = MOBILE_CLEANING_PRESETS.filter(
    (p) => !household.chores.some((c) => c.title === p.title),
  );

  const handleAddCustom = async () => {
    if (customTitle.trim().length < 2 || saving) return;
    setSaving(true);
    try {
      await addChore({
        title: customTitle.trim(),
        description: 'Shared dorm cleaning task',
        effort: customRecurrence === 'DAILY' ? 'LIGHT' : 'MEDIUM',
        points: customRecurrence === 'DAILY' ? 1 : 2,
        recurrence: customRecurrence,
      });
      setCustomTitle('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen tabbed keyboardAvoiding contentContainerStyle={styles.container}>
      <AppHeader
        title="Shared Chores"
        highlightWord="Chores"
        subtitle="Daily and weekly shared house cleaning — never personal laundry."
      />

      <SegmentedPills options={FILTER_OPTIONS} value={filter} onChange={setFilter} />

      {visibleChores.map((chore) => (
        <Card key={chore.id} style={styles.card}>
          <View style={styles.choreHeaderRow}>
            <ChoreIconBadge title={chore.title} size="md" />
            <View style={styles.flex}>
              <View style={styles.rowBetween}>
                <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
                  {chore.title}
                </Text>
                <StatusChip
                  label={chore.recurrence === 'DAILY' ? 'Daily' : 'Weekly'}
                  tone={chore.recurrence === 'DAILY' ? 'info' : 'success'}
                />
              </View>
              <Text style={[typography.supporting, { color: colors.textSecondary, marginTop: 2 }]}>
                {chore.description}
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                {chore.effort} effort • {chore.points} pt{chore.points > 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        </Card>
      ))}

      {household.myRole === 'ADMIN' && (
        <View style={styles.adminSection}>
          <SecondaryButton
            label={showAddForm ? 'Hide Add Chore Form' : '+ Add Shared Cleaning Chore'}
            onPress={() => setShowAddForm((prev) => !prev)}
          />

          {showAddForm && (
            <Card style={styles.card}>
              <Text style={[typography.heading, { color: colors.text }]}>New shared chore</Text>
              <TextField
                label="Chore title"
                placeholder="e.g., Mop shared balcony"
                value={customTitle}
                onChangeText={setCustomTitle}
              />
              <SegmentedPills
                options={RECURRENCE_OPTIONS}
                value={customRecurrence}
                onChange={setCustomRecurrence}
              />
              <PrimaryButton label="Save Chore" onPress={handleAddCustom} />

              {remainingPresets.length > 0 && (
                <View style={styles.presetsWrap}>
                  <Text style={[typography.label, { color: colors.text }]}>
                    Or add from Roomie presets
                  </Text>
                  {remainingPresets.map((preset) => (
                    <SecondaryButton
                      key={preset.key}
                      label={`+ ${preset.title} (${preset.recurrence === 'DAILY' ? 'Daily' : 'Weekly'})`}
                      onPress={() =>
                        addChore({
                          title: preset.title,
                          description: preset.description,
                          effort: preset.effort,
                          points: preset.points,
                          recurrence: preset.recurrence,
                        })
                      }
                    />
                  ))}
                </View>
              )}
            </Card>
          )}
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.sm, padding: spacing.xl },
  choreHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  flex: { flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  adminSection: { gap: spacing.md, paddingTop: spacing.xs },
  presetsWrap: { gap: spacing.sm, paddingTop: spacing.sm },
});
