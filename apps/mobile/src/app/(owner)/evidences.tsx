import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  ChoreIconBadge,
  DashboardSkeleton,
  EmptyState,
  PhotoLightboxModal,
  SegmentedPills,
  StatusChip,
} from '@/components/ui';
import {
  type CompletionEvidenceItem,
  useRoomieWorkspace,
} from '@/features/household/household-context';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

const webPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 4px 12px rgba(139, 115, 85, 0.08), inset 0 2px 3px rgba(255, 255, 255, 0.9)',
      } as object)
    : undefined;

export default function OwnerEvidencesScreen() {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const { width } = useWindowDimensions();
  const { managedUnits, evidences, hydrated, loading, refreshWorkspace } = useRoomieWorkspace();
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{ uri: string; title: string; subtitle: string } | null>(
    null,
  );

  useFocusEffect(
    useCallback(() => {
      void refreshWorkspace();
    }, [refreshWorkspace]),
  );

  if ((!hydrated || loading) && managedUnits.length === 0) {
    return (
      <AppScreen tabbed wide>
        <DashboardSkeleton cards={2} />
      </AppScreen>
    );
  }

  const isWideGrid = width >= 680;
  const filterOptions = [
    { value: 'ALL', label: 'All Units' },
    ...managedUnits.map((u) => ({ value: u.id, label: u.name })),
  ];

  const visibleUnits =
    selectedUnitId === 'ALL'
      ? managedUnits
      : managedUnits.filter((u) => u.id === selectedUnitId);

  const evidencesByUnit = new Map<string, CompletionEvidenceItem[]>();
  for (const item of evidences) {
    const list = evidencesByUnit.get(item.householdId) ?? [];
    list.push(item);
    evidencesByUnit.set(item.householdId, list);
  }

  const toggleUnit = (unitId: string) => {
    setExpandedUnitIds((prev) => ({
      ...prev,
      [unitId]: !(prev[unitId] ?? true),
    }));
  };

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Photo Evidences"
        highlightWord="Evidences"
        subtitle="Organized per unit so you can monitor how each dorm is being cleaned."
      />

      {managedUnits.length > 1 && (
        <SegmentedPills
          options={filterOptions}
          value={selectedUnitId}
          onChange={setSelectedUnitId}
        />
      )}

      {visibleUnits.length === 0 ? (
        <EmptyState
          title="No dorm units yet"
          description="Create a dorm unit to start receiving cleaning photo proofs from tenants."
        />
      ) : (
        visibleUnits.map((unit) => {
          const unitEvidences = evidencesByUnit.get(unit.id) ?? [];
          const isOpen = expandedUnitIds[unit.id] ?? true;
          const latestDate = unitEvidences[0]
            ? new Date(unitEvidences[0].completedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })
            : null;

          return (
            <Card key={unit.id} style={styles.unitCard}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${isOpen ? 'Collapse' : 'Expand'} evidences for ${unit.name}`}
                onPress={() => toggleUnit(unit.id)}
                style={styles.unitHeaderRow}>
                <View style={styles.unitHeaderLeft}>
                  <View
                    style={[
                      styles.unitIconBox,
                      { backgroundColor: colors.surfaceHighlight, borderColor: colors.clayBorder },
                      !isDark && webPillShadow,
                    ]}>
                    <SymbolView
                      name={{ ios: 'building.2.fill', android: 'apartment', web: 'apartment' }}
                      tintColor={colors.text}
                      size={18}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[typography.heading, { color: colors.text }]}>{unit.name}</Text>
                    <Text style={[typography.caption, { color: colors.textSecondary }]}>
                      {unitEvidences.length === 0
                        ? 'No photo proofs uploaded yet'
                        : `${unitEvidences.length} proof${unitEvidences.length === 1 ? '' : 's'} • Latest ${latestDate}`}
                    </Text>
                  </View>
                </View>

                <View style={styles.unitHeaderRight}>
                  <StatusChip
                    label={`${unitEvidences.length}`}
                    tone={unitEvidences.length > 0 ? 'success' : 'neutral'}
                  />
                  <SymbolView
                    name={
                      isOpen
                        ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
                        : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
                    }
                    tintColor={colors.textSecondary}
                    size={18}
                  />
                </View>
              </Pressable>

              {isOpen &&
                (unitEvidences.length === 0 ? (
                  <View
                    style={[
                      styles.unitEmptyBox,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    ]}>
                    <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                      Completed chores with photo proofs from {unit.name} will appear here.
                    </Text>
                  </View>
                ) : (
                  <View style={isWideGrid ? styles.grid : styles.list}>
                    {unitEvidences.map((item) => {
                      const dateStr = new Date(item.completedAt).toLocaleString();
                      const byLine = `${item.completedByName ?? 'Tenant'} • ${item.pointsAwarded} pt${item.pointsAwarded > 1 ? 's' : ''}`;
                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.evidenceCard,
                            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                            isWideGrid && styles.gridCard,
                          ]}>
                          <View style={styles.evidenceHeader}>
                            <ChoreIconBadge title={item.choreTitle} size="sm" />
                            <View style={styles.flex}>
                              <Text style={[typography.label, { color: colors.text }]}>
                                {item.choreTitle}
                              </Text>
                              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                                {byLine}
                              </Text>
                              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                                {dateStr}
                              </Text>
                            </View>
                          </View>

                          {(() => {
                            const photoUrls =
                              item.proofPhotoUrls && item.proofPhotoUrls.length > 0
                                ? item.proofPhotoUrls
                                : item.proofPhotoUrl
                                  ? [item.proofPhotoUrl]
                                  : [];
                            if (photoUrls.length === 0) {
                              return <StatusChip label="Completed without photo" tone="neutral" />;
                            }
                            return (
                              <View>
                                <View style={photoUrls.length > 1 ? styles.photoGrid : undefined}>
                                  {photoUrls.map((uri, idx) => (
                                    <Pressable
                                      key={`${item.id}-photo-${idx}`}
                                      accessibilityRole="button"
                                      accessibilityLabel={`Zoom photo proof ${idx + 1} for ${item.choreTitle}`}
                                      onPress={() =>
                                        setLightbox({
                                          uri,
                                          title: `${item.choreTitle} (${item.householdName})${photoUrls.length > 1 ? ` • ${idx + 1}/${photoUrls.length}` : ''}`,
                                          subtitle: `${byLine} • ${dateStr}`,
                                        })
                                      }
                                      style={photoUrls.length > 1 ? styles.photoThumbWrap : undefined}>
                                      <Image
                                        source={{ uri }}
                                        style={photoUrls.length > 1 ? styles.photoThumb : styles.photo}
                                        contentFit="cover"
                                        accessibilityLabel={`Cleaning proof ${idx + 1} for ${item.choreTitle}`}
                                      />
                                    </Pressable>
                                  ))}
                                </View>
                                <Text
                                  style={[
                                    typography.caption,
                                    { color: colors.textSecondary, marginTop: 4 },
                                  ]}>
                                  Tap photo to inspect full screen
                                </Text>
                              </View>
                            );
                          })()}

                          {Boolean(item.note) && (
                            <Text style={[typography.body, { color: colors.text }]}>
                              &ldquo;{item.note}&rdquo;
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ))}
            </Card>
          );
        })
      )}

      <PhotoLightboxModal
        visible={Boolean(lightbox)}
        uri={lightbox?.uri ?? null}
        title={lightbox?.title}
        subtitle={lightbox?.subtitle}
        onClose={() => setLightbox(null)}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  unitCard: { gap: spacing.md, padding: spacing.lg },
  unitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  unitHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  unitHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  unitIconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitEmptyBox: {
    borderRadius: radii.control,
    borderWidth: 1,
    padding: spacing.md,
  },
  list: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  gridCard: { flexBasis: '48%', flexGrow: 1, minWidth: 260 },
  evidenceCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
  },
  evidenceHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
  },
  flex: { flex: 1 },
  photo: { width: '100%', height: 185, borderRadius: radii.control },
  photoGrid: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  photoThumbWrap: { flex: 1, minWidth: 88 },
  photoThumb: { width: '100%', height: 112, borderRadius: radii.control },
});
