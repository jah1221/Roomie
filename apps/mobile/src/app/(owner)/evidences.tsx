import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  EmptyState,
  PhotoLightboxModal,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
} from '@/components/ui';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function OwnerEvidencesScreen() {
  const { colors } = useRoomieTheme();
  const { width } = useWindowDimensions();
  const { managedUnits, evidences, loading, refreshWorkspace } = useRoomieWorkspace();
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [lightbox, setLightbox] = useState<{ uri: string; title: string; subtitle: string } | null>(
    null,
  );

  const isWideGrid = width >= 680;
  const filterOptions = [
    { value: 'ALL', label: 'All Units' },
    ...managedUnits.map((u) => ({ value: u.id, label: u.name })),
  ];

  const filtered = evidences.filter((item) =>
    selectedUnitId === 'ALL' ? true : item.householdId === selectedUnitId,
  );

  return (
    <AppScreen tabbed wide contentContainerStyle={styles.container}>
      <AppHeader
        title="Photo Evidences"
        subtitle="Review completed shared cleaning proofs across all your dorm units."
        rightAction={
          <SecondaryButton
            label="Refresh"
            size="sm"
            loading={loading}
            loadingLabel="..."
            onPress={() => void refreshWorkspace()}
          />
        }
      />

      {managedUnits.length > 1 && (
        <SegmentedPills
          options={filterOptions}
          value={selectedUnitId}
          onChange={setSelectedUnitId}
        />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="No photo proofs yet"
          description="When tenants mark shared cleaning chores as done and attach photo proof, they appear here."
        />
      ) : (
        <View style={isWideGrid ? styles.grid : styles.list}>
          {filtered.map((item) => {
            const completedLabel = `${new Date(item.completedAt).toLocaleString()} • ${item.pointsAwarded} pt${item.pointsAwarded > 1 ? 's' : ''}`;
            return (
              <Card key={item.id} style={[styles.card, isWideGrid && styles.gridCard]}>
                <View style={styles.rowBetween}>
                  <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
                    {item.choreTitle}
                  </Text>
                  <StatusChip label={item.householdName} tone="info" />
                </View>

                <Text style={[typography.supporting, { color: colors.textSecondary }]}>
                  {completedLabel}
                </Text>

                {item.proofPhotoUrl ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Zoom photo proof for ${item.choreTitle}`}
                    onPress={() =>
                      setLightbox({
                        uri: item.proofPhotoUrl!,
                        title: `${item.choreTitle} (${item.householdName})`,
                        subtitle: completedLabel,
                      })
                    }>
                    <Image
                      source={{ uri: item.proofPhotoUrl }}
                      style={styles.photo}
                      contentFit="cover"
                      accessibilityLabel={`Cleaning proof for ${item.choreTitle}`}
                    />
                    <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                      Tap photo to inspect full screen
                    </Text>
                  </Pressable>
                ) : (
                  <StatusChip label="Completed without photo" tone="neutral" />
                )}

                {Boolean(item.note) && (
                  <Text style={[typography.body, { color: colors.text }]}>
                    &ldquo;{item.note}&rdquo;
                  </Text>
                )}
              </Card>
            );
          })}
        </View>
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
  list: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: { gap: spacing.sm },
  gridCard: { flexBasis: '48%', flexGrow: 1 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  photo: { width: '100%', height: 210, borderRadius: radii.control, marginTop: spacing.xs },
});
