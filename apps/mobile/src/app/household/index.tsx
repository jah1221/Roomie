import { Redirect, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppScreen,
  Card,
  PrimaryButton,
  SecondaryButton,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { AuthHeader, authStyles } from '@/features/auth/auth-shared';
import { useRoomieWorkspace } from '@/features/household/household-context';
import { radii, spacing, typography, useRoomieTheme } from '@/theme';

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
    <AppScreen contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Set up your dorm"
        highlightWord="dorm"
        subtitle="Choose your role to get started with shared cleaning."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/auth/profile'))}
        compact
      />

      <Card variant="highlight" style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={[styles.iconSquircle, styles.ownerIconBox]}>
            <SymbolView
              name={{ ios: 'building.2.fill', android: 'apartment', web: 'apartment' }}
              tintColor="#9A6B16"
              size={20}
            />
          </View>
          <View style={[styles.roleBadge, styles.ownerBadge]}>
            <Text style={[typography.caption, styles.ownerBadgeText]}>Homeowner</Text>
          </View>
        </View>

        <View style={styles.cardCopy}>
          <Text style={[typography.heading, styles.cardTitle, { color: colors.text }]}>
            Create a household
          </Text>
          <Text style={[typography.supporting, styles.cardDesc, { color: colors.textSecondary }]}>
            Pick shared cleaning chores, invite student renters, and track fairness automatically.
          </Text>
        </View>

        <PrimaryButton
          label="Create Household  →"
          onPress={() => router.push('/household/create')}
        />
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={[styles.iconSquircle, styles.renterIconBox]}>
            <SymbolView
              name={{ ios: 'key.fill', android: 'vpn_key', web: 'vpn_key' }}
              tintColor="#6D28D9"
              size={20}
            />
          </View>
          <View style={[styles.roleBadge, styles.renterBadge]}>
            <Text style={[typography.caption, styles.renterBadgeText]}>Student Renter</Text>
          </View>
        </View>

        <View style={styles.cardCopy}>
          <Text style={[typography.heading, styles.cardTitle, { color: colors.text }]}>
            Join with invite code
          </Text>
          <Text style={[typography.supporting, styles.cardDesc, { color: colors.textSecondary }]}>
            Enter your homeowner&apos;s code, scan your class schedule, and approve weekly plans.
          </Text>
        </View>

        <SecondaryButton
          label="Join Household  →"
          onPress={() => router.push('/household/join')}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={[typography.caption, styles.footerNote, { color: colors.textSecondary }]}>
          Shared house cleaning only — never personal laundry.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void logout().then(() => router.replace('/'));
          }}
          style={({ pressed }) => [styles.switchLink, pressed && { opacity: 0.65 }]}>
          <Text style={[typography.caption, styles.switchLinkText, { color: colors.textSecondary }]}>
            Switch account
          </Text>
        </Pressable>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl + 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  iconSquircle: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerIconBox: {
    backgroundColor: '#FDF2D6',
    borderColor: '#F5E3B3',
  },
  renterIconBox: {
    backgroundColor: '#F3ECFD',
    borderColor: '#E3D5FA',
  },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  ownerBadge: {
    backgroundColor: '#FCEBC2',
  },
  ownerBadgeText: {
    color: '#8A5D0F',
    fontWeight: '700',
  },
  renterBadge: {
    backgroundColor: '#EFE6FC',
  },
  renterBadgeText: {
    color: '#5B21B6',
    fontWeight: '700',
  },
  cardCopy: {
    gap: spacing.xs + 2,
  },
  cardTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
  },
  cardDesc: {
    lineHeight: 20,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  footerNote: {
    textAlign: 'center',
    fontWeight: '500',
  },
  switchLink: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
  switchLinkText: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
