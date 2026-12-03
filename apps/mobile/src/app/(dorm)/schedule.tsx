import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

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
import { selectLocalPhoto, takeLocalPhoto } from '@/features/auth/local-photo-picker';
import {
  type MobileExceptionReason,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const EXCEPTION_OPTIONS = [
  { value: 'EXAM_WEEK', label: 'Exam Week' },
  { value: 'SCHOOL_DAY', label: 'School Day' },
  { value: 'GOING_HOME', label: 'Going Home' },
] as const;

const MONDAY_TO_SUNDAY = [
  { dayOfWeek: 1, name: 'Monday' },
  { dayOfWeek: 2, name: 'Tuesday' },
  { dayOfWeek: 3, name: 'Wednesday' },
  { dayOfWeek: 4, name: 'Thursday' },
  { dayOfWeek: 5, name: 'Friday' },
  { dayOfWeek: 6, name: 'Saturday' },
  { dayOfWeek: 0, name: 'Sunday' },
] as const;

function mondayOrder(dayOfWeek: number): number {
  return dayOfWeek === 0 ? 7 : dayOfWeek;
}

export default function DormScheduleScreen() {
  const { colors } = useRoomieTheme();
  const { width } = useWindowDimensions();
  const compact = width < 390;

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

  const [picking, setPicking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingPreviewId, setEditingPreviewId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualDay, setManualDay] = useState('Mon');
  const [manualStart, setManualStart] = useState('2:00 PM');
  const [manualEnd, setManualEnd] = useState('4:00 PM');
  const [manualLabel, setManualLabel] = useState('');

  const [exReason, setExReason] = useState<MobileExceptionReason>('EXAM_WEEK');
  const [exStart, setExStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [exEnd, setExEnd] = useState(() =>
    new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [exNote, setExNote] = useState('');

  if (!household) return null;

  const handleUploadSchedulePhoto = async (source: 'camera' | 'library') => {
    if (picking || analyzing) return;
    setPicking(true);
    setNotice('');
    try {
      const picked =
        source === 'camera'
          ? await takeLocalPhoto({ includeBase64: true, allowsEditing: false })
          : await selectLocalPhoto({ includeBase64: true, allowsEditing: false });
      setPicking(false);
      if (picked.status === 'selected') {
        if (!picked.base64) {
          setNotice('Could not read schedule image data. Please pick another image.');
          return;
        }
        setAnalyzing(true);
        await startAiSchedulePreview({
          mimeType: picked.mimeType ?? 'image/jpeg',
          base64Data: picked.base64,
        });
      } else if (picked.status === 'cancelled') {
        setNotice('Photo selection cancelled. Try again or add blocks manually.');
      } else {
        setNotice(picked.message);
      }
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : 'Could not analyze schedule photo. Please try again or add blocks manually.',
      );
    } finally {
      setPicking(false);
      setAnalyzing(false);
    }
  };

  return (
    <AppScreen
      tabbed
      wide
      keyboardAvoiding
      contentContainerStyle={[styles.container, compact && styles.compactContainer]}>
      <AppHeader
        title="My Schedule"
        highlightWord="Schedule"
        subtitle="Upload or snap your class schedule for AI analysis, or mark busy/away dates. Class details stay private."
      />

      <Card style={[styles.card, compact && styles.compactCard, styles.aiHeroCard]}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
            Scan class schedule with AI
          </Text>
          <StatusChip label="AI" tone="info" />
        </View>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Take a photo or choose a screenshot of your timetable. Roomie extracts course codes,
          subject names, and AM/PM times into an editable preview.
        </Text>
        <View style={compact ? styles.stackedButtons : styles.timeRow}>
          <PrimaryButton
            label="Take Photo"
            size="sm"
            style={compact ? styles.fullWidth : styles.half}
            disabled={picking || analyzing}
            onPress={() => void handleUploadSchedulePhoto('camera')}
          />
          <SecondaryButton
            label="Choose Photo"
            size="sm"
            style={compact ? styles.fullWidth : styles.half}
            disabled={picking || analyzing}
            onPress={() => void handleUploadSchedulePhoto('library')}
          />
        </View>
        {analyzing && (
          <View style={styles.analyzingRow}>
            <ActivityIndicator size="small" color="#7D560F" />
            <Text style={[typography.caption, styles.analyzingText]}>
              Analyzing your schedule with AI...
            </Text>
          </View>
        )}
        {Boolean(notice) && (
          <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>
            {notice}
          </Text>
        )}
      </Card>

      {household.aiPreviewBlocks && (
        <Card
          style={[
            styles.card,
            compact && styles.compactCard,
            { borderColor: colors.primary, borderWidth: 2 },
          ]}>
          <View style={styles.rowBetween}>
            <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
              Editable AI Preview
            </Text>
            <StatusChip
              label={`${household.aiPreviewBlocks.length} block${household.aiPreviewBlocks.length === 1 ? '' : 's'}`}
              tone="warning"
            />
          </View>
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            Review your classes below. Tap Edit on any row to adjust Day, course code, or time.
          </Text>

          <View style={styles.previewList}>
            {[...household.aiPreviewBlocks]
              .sort(
                (a, b) =>
                  mondayOrder(a.dayOfWeek) - mondayOrder(b.dayOfWeek) ||
                  a.startMinute - b.startMinute,
              )
              .map((block) => {
                const isEditing = editingPreviewId === block.id;
                return (
                  <View
                    key={block.id}
                    style={[
                      styles.previewCompactCard,
                      { borderColor: isEditing ? palette.yellow : colors.border },
                    ]}>
                    <View style={styles.previewCompactRow}>
                      <View style={styles.dayBadge}>
                        <Text style={[typography.caption, styles.dayBadgeText]}>
                          {block.dayLabel || 'Day'}
                        </Text>
                      </View>
                      <View style={styles.previewSummaryCopy}>
                        <Text
                          style={[typography.label, styles.wrapText, { color: colors.text }]}
                          numberOfLines={isEditing ? undefined : 1}>
                          {block.privateLabel || 'Busy'}
                        </Text>
                        <Text style={[typography.caption, { color: colors.textSecondary }]}>
                          {block.startTime} – {block.endTime}
                        </Text>
                      </View>
                      <View style={styles.previewRowActions}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setEditingPreviewId(isEditing ? null : block.id)}
                          style={styles.editMiniPill}>
                          <Text style={styles.editMiniText}>{isEditing ? 'Done' : 'Edit'}</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${block.privateLabel || 'block'}`}
                          onPress={() => {
                            if (isEditing) setEditingPreviewId(null);
                            removeAiPreviewBlock(block.id);
                          }}
                          style={styles.removeMiniBtn}>
                          <Text style={styles.removeMiniText}>✕</Text>
                        </Pressable>
                      </View>
                    </View>

                    {isEditing && (
                      <View style={[styles.previewEditBody, { borderColor: colors.border }]}>
                        <TextField
                          label="Day"
                          placeholder="e.g., Mon"
                          value={block.dayLabel}
                          onChangeText={(dayLabel) => updateAiPreviewBlock(block.id, { dayLabel })}
                        />
                        <TextField
                          label="Course code & subject name (private)"
                          placeholder="e.g., CS 101 - Data Structures"
                          value={block.privateLabel}
                          onChangeText={(privateLabel) =>
                            updateAiPreviewBlock(block.id, { privateLabel })
                          }
                        />
                        <View style={styles.timeRow}>
                          <View style={styles.half}>
                            <TextField
                              label="Start (AM/PM)"
                              placeholder="9:00 AM"
                              value={block.startTime}
                              onChangeText={(startTime) =>
                                updateAiPreviewBlock(block.id, { startTime })
                              }
                            />
                          </View>
                          <View style={styles.half}>
                            <TextField
                              label="End (AM/PM)"
                              placeholder="11:00 AM"
                              value={block.endTime}
                              onChangeText={(endTime) =>
                                updateAiPreviewBlock(block.id, { endTime })
                              }
                            />
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
          </View>

          <View style={compact ? styles.stackedButtons : styles.timeRow}>
            <PrimaryButton
              label="Confirm & Save"
              loading={saving}
              style={compact ? styles.fullWidth : styles.half}
              onPress={() => {
                void (async () => {
                  setSaving(true);
                  setNotice('');
                  try {
                    await confirmAiPreview();
                    setNotice('Schedule saved!');
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : 'Could not save schedule.');
                  } finally {
                    setSaving(false);
                  }
                })();
              }}
            />
            <SecondaryButton
              label="Discard"
              style={compact ? styles.fullWidth : undefined}
              onPress={discardAiPreview}
            />
          </View>
        </Card>
      )}

      <Card style={[styles.card, compact && styles.compactCard]}>
        <View style={styles.rowBetween}>
          <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
            Weekly Class Blocks
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {household.scheduleBlocks.length} saved
          </Text>
        </View>

        {household.scheduleBlocks.length === 0 ? (
          <Text style={[typography.supporting, { color: colors.textSecondary }]}>
            No blocks saved yet. Scan your timetable above or add one manually.
          </Text>
        ) : (
          MONDAY_TO_SUNDAY.map((day) => {
            const dayBlocks = household.scheduleBlocks
              .filter((b) => b.dayOfWeek === day.dayOfWeek)
              .sort((a, b) => a.startMinute - b.startMinute);

            return (
              <View key={day.dayOfWeek} style={[styles.daySection, { borderColor: colors.border }]}>
                <View style={styles.rowBetween}>
                  <View style={styles.dayBadge}>
                    <Text style={[typography.caption, styles.dayBadgeText]}>{day.name}</Text>
                  </View>
                  <StatusChip
                    label={dayBlocks.length === 0 ? 'Free' : `${dayBlocks.length} class${dayBlocks.length > 1 ? 'es' : ''}`}
                    tone={dayBlocks.length === 0 ? 'success' : 'info'}
                  />
                </View>

                {dayBlocks.length === 0 ? (
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    No classes scheduled
                  </Text>
                ) : (
                  dayBlocks.map((block) => (
                    <View key={block.id} style={styles.classItem}>
                      <Text style={[typography.label, styles.wrapText, { color: colors.text }]}>
                        {block.privateLabel || 'Busy'}
                      </Text>
                      <Text style={[typography.supporting, styles.wrapText, { color: colors.textSecondary }]}>
                        {block.startTime} – {block.endTime}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            );
          })
        )}

        <SecondaryButton
          label={showManualForm ? 'Hide Manual Entry' : '+ Add Block Manually'}
          onPress={() => setShowManualForm((prev) => !prev)}
        />

        {showManualForm && (
          <View style={[styles.previewItem, { borderColor: colors.border }]}>
            <TextField label="Day" placeholder="e.g., Mon" value={manualDay} onChangeText={setManualDay} />
            <TextField
              label="Course code & subject name (private)"
              placeholder="e.g., CHEM 101 - General Chemistry"
              value={manualLabel}
              onChangeText={setManualLabel}
            />
            <View style={styles.timeRow}>
              <View style={styles.half}>
                <TextField
                  label="Start (AM/PM)"
                  placeholder="2:00 PM"
                  value={manualStart}
                  onChangeText={setManualStart}
                />
              </View>
              <View style={styles.half}>
                <TextField
                  label="End (AM/PM)"
                  placeholder="4:00 PM"
                  value={manualEnd}
                  onChangeText={setManualEnd}
                />
              </View>
            </View>
            <PrimaryButton
              label="Save Block"
              loading={saving}
              onPress={() => {
                void (async () => {
                  setSaving(true);
                  setNotice('');
                  try {
                    await addManualScheduleBlock({
                      dayLabel: manualDay,
                      startTime: manualStart,
                      endTime: manualEnd,
                      privateLabel: manualLabel.trim() || 'Busy',
                    });
                    setManualLabel('');
                    setShowManualForm(false);
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : 'Could not save schedule block.');
                  } finally {
                    setSaving(false);
                  }
                })();
              }}
            />
          </View>
        )}
      </Card>

      <Card style={[styles.card, compact && styles.compactCard]}>
        <Text style={[typography.heading, { color: colors.text }]}>Busy or away dates</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Mark exam week, heavy school days, or trips home so chores route around your schedule.
        </Text>

        <SegmentedPills
          options={EXCEPTION_OPTIONS}
          value={exReason}
          onChange={(val) => setExReason(val)}
        />

        <View style={compact ? styles.stackedButtons : styles.timeRow}>
          <View style={compact ? styles.fullWidth : styles.half}>
            <TextField label="Start date" value={exStart} onChangeText={setExStart} />
          </View>
          <View style={compact ? styles.fullWidth : styles.half}>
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
          loading={saving}
          onPress={() => {
            void (async () => {
              setSaving(true);
              setNotice('');
              try {
                await addBusyException({
                  startDate: exStart,
                  endDate: exEnd,
                  reason: exReason,
                  privateNote: exNote.trim(),
                });
                setExNote('');
                setNotice('Busy / away dates saved!');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Could not save busy dates.');
              } finally {
                setSaving(false);
              }
            })();
          }}
        />

        {household.exceptions.map((ex) => (
          <View key={ex.id} style={[styles.savedRow, { borderColor: colors.border }]}>
            <Text style={[typography.label, styles.wrapText, { color: colors.text }]}>
              {ex.startDate} → {ex.endDate} ({ex.reason.replace('_', ' ')})
            </Text>
            {Boolean(ex.privateNote) && (
              <Text style={[typography.supporting, styles.wrapText, { color: colors.textSecondary }]}>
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
  container: { gap: spacing.xl },
  dayBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: '#FCEBC2',
  },
  dayBadgeText: {
    color: '#7D560F',
    fontWeight: '800',
  },
  analyzingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: '#FFF5D6',
    borderWidth: 1,
    borderColor: '#F6E2A4',
  },
  analyzingText: {
    color: '#7D560F',
    fontWeight: '700',
  },
  previewList: {
    gap: spacing.sm,
  },
  previewCompactCard: {
    borderWidth: 1.5,
    borderRadius: 16,
    backgroundColor: '#FFFDF8',
    padding: 12,
    gap: spacing.sm,
  },
  previewCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  previewSummaryCopy: {
    flex: 1,
    gap: 2,
  },
  previewRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editMiniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#F4F0E7',
    borderWidth: 1,
    borderColor: '#E5DEC9',
  },
  editMiniText: {
    color: palette.charcoal,
    fontSize: 12,
    fontWeight: '700',
  },
  removeMiniBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEECE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeMiniText: {
    color: '#B42318',
    fontSize: 12,
    fontWeight: '800',
  },
  previewEditBody: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
  compactContainer: { gap: spacing.md },
  card: { gap: spacing.md, padding: spacing.xl },
  compactCard: { padding: spacing.lg },
  aiHeroCard: { backgroundColor: '#F6F1FF', borderColor: palette.lavender },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1, flexShrink: 1 },
  wrapText: { flexShrink: 1 },
  previewItem: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1 },
  savedRow: { paddingTop: spacing.md, borderTopWidth: 1, gap: spacing.xs },
  daySection: { paddingTop: spacing.md, borderTopWidth: 1, gap: spacing.xs },
  classItem: { paddingLeft: spacing.sm, paddingTop: 2, gap: 2 },
  savedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  timeRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  stackedButtons: { gap: spacing.sm },
  fullWidth: { width: '100%' },
  half: { flex: 1, minWidth: 0 },
});
