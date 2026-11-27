import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  EmptyState,
  SecondaryButton,
  SegmentedPills,
  StatusChip,
} from '@/components/ui';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

export default function OwnerEvidencesScreen() {
  const { colors } = useRoomieTheme();
  const { managedUnits, evidences, loading, refreshWorkspace } = useRoomieWorkspace();
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');

  const filterOptions = [
    { value: 'ALL', label: 'All Units' },
    ...managedUnits.map((u) => ({ value: u.id, label: u.name })),
  ];

  const filtered = evidences.filter((item) =>
    selectedUnitId === 'ALL' ? true : item.householdId === selectedUnitId,
  );

  return (
    <AppScreen tabbed contentContainerStyle={styles.container}>
      <AppHeader
        title="Photo Evidences"
        subtitle="Review completed shared cleaning proofs across all your dorm units."
      />

      {managedUnits.length > 1 && (
        <SegmentedPills
          options={filterOptions}
          value={selectedUnitId}
          onChange={setSelectedUnitId}
        />
      )}

      <SecondaryButton
        label="Refresh Evidences"
        loading={loading}
        loadingLabel="Refreshing..."
        onPress={() => void refreshWorkspace()}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No photo proofs yet"
          description="When tenants mark shared cleaning chores as done and attach photo proof, they appear here."
        />
      ) : (
        filtered.map((item) => (
          <Card key={item.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
                {item.choreTitle}
              </Text>
              <StatusChip label={item.householdName} tone="info" />
            </View>

            <Text style={[typography.supporting, { color: colors.textSecondary }]}>
              Completed {new Date(item.completedAt).toLocaleString()} • {item.pointsAwarded} pt
              {item.pointsAwarded > 1 ? 's' : ''}
            </Text>

            {item.proofPhotoUrl ? (
              <Image
                source={{ uri: item.proofPhotoUrl }}
                style={styles.photo}
                contentFit="cover"
                accessibilityLabel={`Cleaning proof for ${item.choreTitle}`}
              />
            ) : (
              <StatusChip label="Completed without photo" tone="neutral" />
            )}

            {Boolean(item.note) && (
              <Text style={[typography.body, { color: colors.text }]}>&ldquo;{item.note}&rdquo;</Text>
            )}
          </Card>
        ))
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.sm, padding: spacing.xl },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  photo: { width: '100%', height: 220, borderRadius: radii.control, marginTop: spacing.xs },
});
