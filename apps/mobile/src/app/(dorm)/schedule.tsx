import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
  TextButton,
  TextField,
} from '@/components/ui';
import { selectLocalPhoto } from '@/features/auth/local-photo-picker';
import {
  type MobileExceptionReason,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { palette, spacing, typography, useRoomieTheme } from '@/theme';

const EXCEPTION_OPTIONS = [
  { value: 'EXAM_WEEK', label: 'Exam Week' },
  { value: 'SCHOOL_DAY', label: 'School Day' },
  { value: 'GOING_HOME', label: 'Going Home' },
] as const;

export default function DormScheduleScreen() {
  const { colors } = useRoomieTheme();
  const {
    household,
    startAiSchedulePreview,
    updateAiPreviewBlock,
    removeAiPreviewBlock,
    confirmAiPreview,
    discardAiPreview,
    addManualScheduleBlock,
    addBusyException,
  } = useRoomieWorkspace();

  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualDay, setManualDay] = useState('Mon / Wed');
  const [manualStart, setManualStart] = useState('14:00');
  const [manualEnd, setManualEnd] = useState('16:00');
  const [manualLabel, setManualLabel] = useState('');

  const [exReason, setExReason] = useState<MobileExceptionReason>('EXAM_WEEK');
  const [exStart, setExStart] = useState('2026-12-07');
  const [exEnd, setExEnd] = useState('2026-12-11');
  const [exNote, setExNote] = useState('');

  if (!household) return null;

  const handleUploadSchedulePhoto = async () => {
    setUploading(true);
    setNotice('');
    try {
      const picked = await selectLocalPhoto();
      if (picked.status === 'selected') {
        startAiSchedulePreview();
      } else if (picked.status === 'cancelled') {
        setNotice('Photo selection cancelled. Try again or add blocks manually.');
      } else {
        setNotice(picked.message);
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppScreen tabbed keyboardAvoiding contentContainerStyle={styles.container}>
      <AppHeader
        title="My Schedule"
        subtitle="Upload your class schedule for AI analysis or mark busy/away dates. Class names stay private."
      />

      <Card style={[styles.card, styles.aiHeroCard]}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
            Scan class schedule with AI
          </Text>
          <StatusChip label="AI" tone="info" />
        </View>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Upload a screenshot or photo of your timetable. You&apos;ll get an editable preview to fix
          any mistake before saving.
        </Text>
        <PrimaryButton
          label="Upload Schedule Photo"
          loading={uploading}
          loadingLabel="Analyzing schedule..."
          onPress={() => void handleUploadSchedulePhoto()}
        />
        {Boolean(notice) && (
          <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>
            {notice}
          </Text>
        )}
      </Card>

      {household.aiPreviewBlocks && (
        <Card style={[styles.card, { borderColor: colors.primary, borderWidth: 2 }]}>
          <View style={styles.rowBetween}>
            <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
              Editable AI Preview
            </Text>
            <StatusChip label="Review" tone="warning" />
          </View>
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            Fix any day, time, or class name below before saving to your schedule.
          </Text>

          {household.aiPreviewBlocks.map((block) => (
            <View key={block.id} style={[styles.previewItem, { borderColor: colors.border }]}>
              <View style={styles.timeRow}>
                <View style={styles.half}>
                  <TextField
                    label="Days"
                    value={block.dayLabel}
                    onChangeText={(dayLabel) => updateAiPreviewBlock(block.id, { dayLabel })}
                  />
                </View>
                <View style={styles.half}>
                  <TextField
                    label="Class (private)"
                    value={block.privateLabel}
                    onChangeText={(privateLabel) => updateAiPreviewBlock(block.id, { privateLabel })}
                  />
                </View>
              </View>
              <View style={styles.timeRow}>
                <View style={styles.half}>
                  <TextField
                    label="Start"
                    value={block.startTime}
                    onChangeText={(startTime) => updateAiPreviewBlock(block.id, { startTime })}
                  />
                </View>
                <View style={styles.half}>
                  <TextField
                    label="End"
                    value={block.endTime}
                    onChangeText={(endTime) => updateAiPreviewBlock(block.id, { endTime })}
                  />
                </View>
              </View>
              <TextButton label="Remove block" onPress={() => removeAiPreviewBlock(block.id)} />
            </View>
          ))}

          <View style={styles.timeRow}>
            <PrimaryButton
              label="Confirm & Save"
              style={styles.half}
              onPress={confirmAiPreview}
            />
            <SecondaryButton label="Discard" onPress={discardAiPreview} />
          </View>
        </Card>
      )}

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, { color: colors.text }]}>Weekly Class Blocks</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {household.scheduleBlocks.length} saved
          </Text>
        </View>

        {household.scheduleBlocks.length === 0 ? (
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            No blocks saved yet. Upload a timetable photo above or add one manually.
          </Text>
        ) : (
          household.scheduleBlocks.map((block) => (
            <View key={block.id} style={[styles.savedRow, { borderColor: colors.border }]}>
              <View style={styles.rowBetween}>
                <Text style={[typography.label, { color: colors.text }]}>{block.dayLabel}</Text>
                <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                  {block.startTime} – {block.endTime}
                </Text>
              </View>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                {block.privateLabel || 'Busy'} • Private to you
              </Text>
            </View>
          ))
        )}

        <SecondaryButton
          label={showManualForm ? 'Hide Manual Entry' : '+ Add Block Manually'}
          onPress={() => setShowManualForm((prev) => !prev)}
        />

        {showManualForm && (
          <View style={[styles.previewItem, { borderColor: colors.border }]}>
            <TextField label="Days" value={manualDay} onChangeText={setManualDay} />
            <View style={styles.timeRow}>
              <View style={styles.half}>
                <TextField label="Start" value={manualStart} onChangeText={setManualStart} />
              </View>
              <View style={styles.half}>
                <TextField label="End" value={manualEnd} onChangeText={setManualEnd} />
              </View>
            </View>
            <TextField
              label="Private label (optional)"
              placeholder="e.g., Chemistry Lab"
              value={manualLabel}
              onChangeText={setManualLabel}
            />
            <PrimaryButton
              label="Save Block"
              onPress={() => {
                addManualScheduleBlock({
                  dayLabel: manualDay,
                  startTime: manualStart,
                  endTime: manualEnd,
                  privateLabel: manualLabel.trim() || 'Busy',
                });
                setManualLabel('');
                setShowManualForm(false);
              }}
            />
          </View>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Busy or away dates</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Mark exam week, heavy school days, or trips home so chores route around your schedule.
        </Text>

        <SegmentedPills
          options={EXCEPTION_OPTIONS}
          value={exReason}
          onChange={(val) => setExReason(val)}
        />

        <View style={styles.timeRow}>
          <View style={styles.half}>
            <TextField label="Start date" value={exStart} onChangeText={setExStart} />
          </View>
          <View style={styles.half}>
            <TextField label="End date" value={exEnd} onChangeText={setExEnd} />
          </View>
        </View>
        <TextField
          label="Private note (optional)"
          placeholder="e.g., Finals week or visiting home"
          value={exNote}
          onChangeText={setExNote}
        />
        <PrimaryButton
          label="Save Busy / Away Dates"
          onPress={() => {
            addBusyException({
              startDate: exStart,
              endDate: exEnd,
              reason: exReason,
              privateNote: exNote.trim(),
            });
            setExNote('');
          }}
        />

        {household.exceptions.map((ex) => (
          <View key={ex.id} style={[styles.savedRow, { borderColor: colors.border }]}>
            <Text style={[typography.label, { color: colors.text }]}>
              {ex.startDate} → {ex.endDate} ({ex.reason.replace('_', ' ')})
            </Text>
            {Boolean(ex.privateNote) && (
              <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                {ex.privateNote}
              </Text>
            )}
          </View>
        ))}
      </Card>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl },
  aiHeroCard: { backgroundColor: '#F6F1FF', borderColor: palette.lavender },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  previewItem: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1 },
  savedRow: { paddingTop: spacing.sm, borderTopWidth: 1, gap: spacing.xs },
  timeRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  half: { flex: 1 },
});
