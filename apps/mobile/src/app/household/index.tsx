import { Redirect, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
  StatusChip,
  TextButton,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { palette, spacing, typography, useRoomieTheme } from '@/theme';

export default function HouseholdEntryScreen() {
  const { colors } = useRoomieTheme();
  const { logout } = useAuth();
  const { household, isHomeowner, hydrated } = useRoomieWorkspace();

  if (hydrated && isHomeowner) {
    return <Redirect href="/(owner)/units" />;
  }
  if (hydrated && household?.membershipStatus === 'ACTIVE') {
    return <Redirect href="/(dorm)/home" />;
  }
  if (hydrated && household?.membershipStatus === 'PENDING') {
    return <Redirect href="/household/pending" />;
  }

  return (
    <AppScreen contentContainerStyle={styles.container}>
      <AppHeader
        title="Set up your dorm"
        subtitle="Create a dorm as the homeowner or join your roommates with an invite code."
        onBack={() => router.back()}
      />

      <Card variant="highlight" style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.titleIdentity}>
            <View style={[styles.iconSquircle, { backgroundColor: '#FDF2D6', borderColor: '#F6E5B8' }]}>
              <SymbolView
                name={{ ios: 'building.2.fill', android: 'apartment', web: 'apartment' }}
                tintColor="#9A6B16"
                size={20}
              />
            </View>
            <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
              Create a household
            </Text>
          </View>
          <StatusChip label="Homeowner" tone="warning" />
        </View>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Pick shared daily and weekly cleaning chores, invite student renters, and track fairness
          automatically.
        </Text>
        <PrimaryButton
          label="Create Household"
          onPress={() => router.push('/household/create')}
        />
      </Card>

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.titleIdentity}>
            <View style={[styles.iconSquircle, { backgroundColor: '#F3ECFD', borderColor: '#E3D5FA' }]}>
              <SymbolView
                name={{ ios: 'key.fill', android: 'vpn_key', web: 'vpn_key' }}
                tintColor="#6D28D9"
                size={20}
              />
            </View>
            <Text style={[typography.heading, styles.flex, { color: colors.text }]}>
              Join with invite code
            </Text>
          </View>
          <StatusChip label="Student Renter" tone="info" />
        </View>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Enter your homeowner&apos;s invite code, scan your class schedule with AI, and approve
          your weekly cleaning plan.
        </Text>
        <SecondaryButton
          label="Join Household"
          onPress={() => router.push('/household/join')}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={[typography.supporting, { color: colors.textSecondary, textAlign: 'center' }]}>
          Shared house cleaning only — never personal laundry.
        </Text>
        <TextButton
          label="Log Out"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  card: { gap: spacing.md, padding: spacing.xl },
  ownerCard: { backgroundColor: '#FFF9E6', borderColor: palette.yellow },
  renterCard: { backgroundColor: '#F6F1FF', borderColor: palette.lavender },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconSquircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  footer: { paddingTop: spacing.sm },
});
