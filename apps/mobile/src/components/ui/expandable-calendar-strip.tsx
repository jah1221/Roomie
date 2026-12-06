import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const webYellowPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(221, 176, 47, 0.30), inset 0 2px 3px rgba(255, 255, 255, 0.5)',
      } as object)
    : undefined;

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildWeekForDate(anchor: Date, todayKey: string) {
  const day = anchor.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + diffToMonday);

  return DAY_LABELS.map((label, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const key = toDateKey(d);
    return {
      key,
      label,
      date: d,
      dateNum: d.getDate(),
      isToday: key === todayKey,
    };
  });
}

function buildMonthGrid(year: number, month: number, todayKey: string) {
  const firstOfMonth = new Date(year, month, 1);
  const firstWeekday = (firstOfMonth.getDay() + 6) % 7; // 0=Mon..6=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, idx) => {
    const dayOffset = idx - firstWeekday + 1;
    const d = new Date(year, month, dayOffset);
    const key = toDateKey(d);
    return {
      key,
      date: d,
      dateNum: d.getDate(),
      inCurrentMonth: d.getMonth() === month,
      isToday: key === todayKey,
    };
  });
}

export function ExpandableCalendarStrip({
  markedDates,
  onSelectDate,
}: {
  markedDates?: Record<string, 'pending' | 'done'>;
  onSelectDate?: (dateKey: string) => void;
} = {}) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [expanded, setExpanded] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const handlePickDate = (d: Date) => {
    setSelectedDate(d);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    onSelectDate?.(toDateKey(d));
  };

  const selectedKey = toDateKey(selectedDate);
  const weekDays = useMemo(() => buildWeekForDate(selectedDate, todayKey), [selectedDate, todayKey]);
  const monthCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, todayKey),
    [viewYear, viewMonth, todayKey],
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const monthLabel = `${MONTH_NAMES[viewMonth]} ${viewYear}`;

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.monthNav}>
          {expanded && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              hitSlop={8}
              onPress={() => shiftMonth(-1)}
              style={({ pressed }) => [
                styles.navBtn,
                { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                tintColor={colors.text}
                size={14}
              />
            </Pressable>
          )}
          <Text style={[typography.caption, styles.monthText, { color: colors.text }]}>
            {monthLabel}
          </Text>
          {expanded && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              hitSlop={8}
              onPress={() => shiftMonth(1)}
              style={({ pressed }) => [
                styles.navBtn,
                { backgroundColor: colors.pillBg, borderColor: colors.pillBorder },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                tintColor={colors.text}
                size={14}
              />
            </Pressable>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse calendar to week' : 'Expand calendar to month'}
          onPress={() => {
            setViewYear(selectedDate.getFullYear());
            setViewMonth(selectedDate.getMonth());
            setExpanded((prev) => !prev);
          }}
          style={({ pressed }) => [
            styles.expandPill,
            { backgroundColor: colors.warningBg },
            pressed && styles.pressed,
          ]}>
          <Text style={[typography.caption, styles.expandText, { color: colors.warningText }]}>
            {expanded ? 'Week' : 'Month'}
          </Text>
          <SymbolView
            name={
              expanded
                ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
                : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
            }
            tintColor={colors.warningText}
            size={13}
          />
        </Pressable>
      </View>

      {!expanded ? (
        <View style={styles.weekRow}>
          {weekDays.map((day) => {
            const active = day.key === selectedKey;
            const marker = markedDates?.[day.key];
            return (
              <Pressable
                key={day.key}
                accessibilityRole="button"
                accessibilityLabel={`${day.label} ${day.dateNum}`}
                onPress={() => handlePickDate(day.date)}
                style={[
                  styles.dayPill,
                  active
                    ? [
                        styles.dayPillActive,
                        { backgroundColor: colors.primary },
                        !isDark && webYellowPillShadow,
                      ]
                    : { backgroundColor: colors.surfaceSubtle },
                ]}>
                <View
                  style={[
                    styles.dateCircle,
                    { backgroundColor: active ? '#FFFFFF' : colors.pillBg },
                  ]}>
                  <Text
                    style={[
                      typography.caption,
                      styles.tabular,
                      {
                        color: active ? palette.charcoal : colors.text,
                        fontWeight: active || day.isToday ? '800' : '600',
                      },
                    ]}>
                    {day.dateNum}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.dayLabel,
                    { color: active ? palette.charcoal : colors.textSecondary },
                  ]}>
                  {day.label}
                </Text>
                <View
                  style={[
                    styles.markerDot,
                    marker === 'done'
                      ? styles.markerDone
                      : marker === 'pending'
                        ? active
                          ? styles.markerPendingActive
                          : styles.markerPending
                        : styles.markerHidden,
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.monthWrap}>
          <View style={styles.weekdayHeaderRow}>
            {DAY_LABELS.map((label) => (
              <Text
                key={label}
                style={[styles.weekdayHeaderText, { color: colors.textSecondary }]}>
                {label}
              </Text>
            ))}
          </View>
          <View style={styles.monthGrid}>
            {monthCells.map((cell) => {
              const isSelected = cell.key === selectedKey;
              const marker = markedDates?.[cell.key];
              return (
                <View key={cell.key} style={styles.monthCell}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.date.toDateString()}`}
                    hitSlop={6}
                    onPress={() => handlePickDate(cell.date)}
                    style={[
                      styles.monthDayBtn,
                      isSelected && [
                        styles.monthDaySelected,
                        { backgroundColor: colors.primary },
                        !isDark && webYellowPillShadow,
                      ],
                      !isSelected &&
                        cell.isToday && [
                          styles.monthDayToday,
                          {
                            backgroundColor: isDark ? colors.warningBg : '#FFF9E6',
                            borderColor: isDark ? colors.warningBorder : palette.yellow,
                          },
                        ],
                    ]}>
                    <Text
                      style={[
                        typography.caption,
                        styles.tabular,
                        {
                          color: isSelected
                            ? palette.charcoal
                            : cell.inCurrentMonth
                              ? colors.text
                              : isDark
                                ? '#6E6960'
                                : '#B9B2A6',
                          fontWeight: isSelected || cell.isToday ? '800' : '600',
                        },
                      ]}>
                      {cell.dateNum}
                    </Text>
                    <View
                      style={[
                        styles.monthDot,
                        marker === 'done'
                          ? styles.markerDone
                          : marker === 'pending'
                            ? isSelected
                              ? styles.markerPendingActive
                              : styles.markerPending
                            : styles.markerHidden,
                      ]}
                    />
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE7D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    fontWeight: '700',
  },
  expandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#FCEBC2',
  },
  expandText: {
    color: '#8A5D0F',
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 20,
    gap: 5,
  },
  dayPillIdle: {
    backgroundColor: '#FAF7F0',
  },
  dayPillActive: {
    backgroundColor: palette.yellow,
  },
  dateCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleActive: {
    backgroundColor: '#FFFFFF',
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  monthWrap: {
    gap: 6,
    paddingTop: 4,
  },
  weekdayHeaderRow: {
    flexDirection: 'row',
  },
  weekdayHeaderText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
  },
  monthCell: {
    width: '14.2857%',
    alignItems: 'center',
  },
  monthDayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthDaySelected: {
    backgroundColor: palette.yellow,
  },
  monthDayToday: {
    borderWidth: 1.5,
    borderColor: palette.yellow,
    backgroundColor: '#FFF9E6',
  },
  markerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  monthDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 1,
  },
  markerPending: {
    backgroundColor: '#E65A4F',
  },
  markerPendingActive: {
    backgroundColor: palette.charcoal,
  },
  markerDone: {
    backgroundColor: '#16A34A',
  },
  markerHidden: {
    backgroundColor: 'transparent',
  },
  tabular: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.78, transform: [{ scale: 0.96 }] },
});
