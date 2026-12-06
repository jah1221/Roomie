import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  AppScreen,
  Card,
  ConfirmModal,
  DashboardSkeleton,
  PrimaryButton,
  SecondaryButton,
  SegmentedPills,
  TextField,
  UserAvatar,
} from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useRoomieWorkspace } from '@/features/household/household-context';
import {
  humanAvatars,
  pastelColors,
  validateDisplayName,
  type AvatarId,
} from '@/features/auth/auth-logic';
import { avatarImages } from '@/features/auth/avatar-assets';
import { ChangeEmailCard } from '@/features/auth/change-email-card';
import { selectLocalPhoto } from '@/features/auth/local-photo-picker';
import { roomieApi } from '@/services/api-client';
import {
  palette,
  radii,
  spacing,
  typography,
  useRoomieTheme,
  useThemePreference,
  type ThemePreference,
} from '@/theme';

const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const satisfies ReadonlyArray<{ value: ThemePreference; label: string }>;

export default function AccountSettingsScreen() {
  const { colors } = useRoomieTheme();
  const { preference, setPreference } = useThemePreference();
  const { isAuthenticated, state, updateProfile, logout } = useAuth();
  const { refreshWorkspace } = useRoomieWorkspace();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [displayName, setDisplayName] = useState(state.user?.displayName ?? '');
  const [avatarId, setAvatarId] = useState<string | null>(
    state.user?.avatarId ?? humanAvatars[0].id,
  );
  const [avatarBg, setAvatarBg] = useState<string | null>(
    state.user?.avatarBg ?? pastelColors[0].value,
  );
  const [photoUrl, setPhotoUrl] = useState<string | null>(state.user?.photoUrl ?? null);
  const [pendingPhoto, setPendingPhoto] = useState<{
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    base64Data: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');

  if (state.hydrating) {
    return (
      <AppScreen wide>
        <DashboardSkeleton cards={2} compactHeader />
      </AppScreen>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/auth/sign-in" />;
  }

  const handlePickPhoto = async () => {
    if (pickingPhoto) return;
    setPickingPhoto(true);
    setProfileError('');
    setProfileNotice('');
    try {
      const picked = await selectLocalPhoto({
        includeBase64: true,
        allowsEditing: true,
        maxDimension: 512,
      });
      if (picked.status === 'selected') {
        if (!picked.base64) {
          setProfileError('Could not read photo data. Please choose another image.');
          return;
        }
        setPhotoUrl(picked.uri);
        setPendingPhoto({
          mimeType: picked.mimeType ?? 'image/jpeg',
          base64Data: picked.base64,
        });
        setAvatarId(null);
      } else if (picked.status === 'error') {
        setProfileError(picked.message);
      }
    } finally {
      setPickingPhoto(false);
    }
  };

  const handleSaveProfile = async () => {
    if (saving) return;
    const validationErr = validateDisplayName(displayName);
    if (validationErr) {
      setProfileError(validationErr);
      return;
    }
    setSaving(true);
    setProfileError('');
    setProfileNotice('');
    try {
      let finalPhotoUrl = photoUrl;
      if (pendingPhoto && state.accessToken) {
        const uploaded = await roomieApi.uploadProofPhoto(state.accessToken, pendingPhoto);
        finalPhotoUrl = uploaded.url;
        setPhotoUrl(uploaded.url);
        setPendingPhoto(null);
      }
      await updateProfile({
        displayName: displayName.trim(),
        avatarId: finalPhotoUrl ? null : avatarId,
        avatarBg,
        photoUrl: finalPhotoUrl,
      });
      void refreshWorkspace();
      setProfileNotice('Profile saved!');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen wide keyboardAvoiding contentContainerStyle={styles.container}>
      <AppHeader
        title="Account Settings"
        highlightWord="Settings"
        subtitle="Manage your profile, email address, and app appearance."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        backLabel="Back"
      />

      {/* Profile Editor Card */}
      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Profile</Text>

        <View style={styles.previewRow}>
          <UserAvatar
            displayName={displayName || state.user?.displayName || 'Roomie'}
            avatarId={avatarId}
            avatarBg={avatarBg}
            photoUrl={photoUrl}
            size={64}
          />
          <View style={styles.previewActions}>
            <SecondaryButton
              label={pickingPhoto ? 'Opening...' : photoUrl ? 'Change Photo' : 'Upload Photo'}
              size="sm"
              disabled={pickingPhoto}
              onPress={() => void handlePickPhoto()}
            />
            {photoUrl && (
              <SecondaryButton
                label="Use Clay Avatar"
                size="sm"
                onPress={() => {
                  setPhotoUrl(null);
                  setPendingPhoto(null);
                  setAvatarId(humanAvatars[0].id);
                }}
              />
            )}
          </View>
        </View>

        <TextField
          label="Display Name"
          placeholder="Your name"
          value={displayName}
          onChangeText={(text) => {
            setDisplayName(text);
            setProfileError('');
            setProfileNotice('');
          }}
        />

        <View style={styles.pickerBlock}>
          <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
            Choose a 3D Clay Avatar
          </Text>
          <View style={styles.avatarGrid}>
            {humanAvatars.map((item) => {
              const selected = !photoUrl && avatarId === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => {
                    setPhotoUrl(null);
                    setPendingPhoto(null);
                    setAvatarId(item.id as AvatarId);
                    setProfileNotice('');
                  }}
                  style={[
                    styles.avatarChoice,
                    {
                      backgroundColor: avatarBg ?? pastelColors[0].value,
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: selected ? 2.5 : 1,
                    },
                  ]}>
                  <Image
                    source={avatarImages[item.id]}
                    style={styles.avatarChoiceImg}
                    resizeMode="cover"
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.pickerBlock}>
          <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
            Avatar Background
          </Text>
          <View style={styles.swatchRow}>
            {pastelColors.map((swatch) => {
              const selected = avatarBg === swatch.value;
              return (
                <Pressable
                  key={swatch.value}
                  accessibilityRole="button"
                  accessibilityLabel={swatch.label}
                  onPress={() => {
                    setAvatarBg(swatch.value);
                    setProfileNotice('');
                  }}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: swatch.value,
                      borderColor: selected ? colors.primary : colors.border,
                      borderWidth: selected ? 3 : 1.5,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {Boolean(profileError) && (
          <Text style={[typography.caption, { color: colors.error, fontWeight: '600' }]}>
            {profileError}
          </Text>
        )}
        {Boolean(profileNotice) && (
          <Text style={[typography.caption, { color: colors.warningText, fontWeight: '600' }]}>
            {profileNotice}
          </Text>
        )}

        <PrimaryButton
          label="Save Profile"
          loading={saving}
          loadingLabel="Saving..."
          onPress={() => void handleSaveProfile()}
        />
      </Card>

      {/* OTP-Verified Change Email */}
      <ChangeEmailCard />

      {/* Appearance */}
      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Appearance</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Switch between warm light mode, simple dark mode, or your device setting.
        </Text>
        <SegmentedPills
          options={APPEARANCE_OPTIONS}
          value={preference}
          onChange={setPreference}
        />
      </Card>

      {/* Sign Out */}
      <Card style={styles.card}>
        <Text style={[typography.heading, { color: colors.text }]}>Session</Text>
        <Text style={[typography.supporting, { color: colors.textSecondary }]}>
          Your units, chores, and schedules stay safely saved when you sign out.
        </Text>
        <SecondaryButton
          label="Sign Out"
          onPress={() => setLogoutModalOpen(true)}
        />
      </Card>

      <ConfirmModal
        visible={logoutModalOpen}
        tone="destructive"
        title="Sign out of Roomie?"
        message="Your units, chores, and schedules stay safely saved. You can sign back in anytime."
        confirmLabel="Sign Out"
        loading={loggingOut}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLoggingOut(true);
          void logout()
            .then(() => router.replace('/'))
            .finally(() => {
              setLoggingOut(false);
              setLogoutModalOpen(false);
            });
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  previewActions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pickerBlock: {
    gap: spacing.sm,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  avatarChoice: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarChoiceImg: {
    width: '100%',
    height: '100%',
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
  },
  centerText: {
    color: palette.charcoal,
  },
});
