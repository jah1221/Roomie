import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Linking, Platform, Text, TextInput, View } from 'react-native';

import {
  AppScreen,
  Card,
  DashboardSkeleton,
  PrimaryButton,
  SecondaryButton,
  TextButton,
  TextField,
} from '@/components/ui';
import { roomieApi, RoomieApiError } from '@/services/api-client';
import { typography, useRoomieTheme } from '@/theme';
import { useAuth } from './auth-context';
import { pastelColors, validateDisplayName, type DemoProfile } from './auth-logic';
import { AuthHeader, DemoRequestError, authStyles } from './auth-shared';
import { selectLocalPhoto } from './local-photo-picker';
import { HumanAvatarPicker, PastelColorPicker, ProfilePreview } from './profile-customization';

export function ProfileSetupScreen() {
  const { colors } = useRoomieTheme();
  const { state, isAuthenticated, updateProfile, editEmail } = useAuth();
  const [profile, setProfile] = useState<DemoProfile>({
    displayName: state.user?.displayName ?? '',
    avatarId: (state.user?.avatarId as DemoProfile['avatarId']) ?? undefined,
    backgroundColor: (state.user?.avatarBg as DemoProfile['backgroundColor']) ?? pastelColors[0].value,
    photoUri: state.user?.photoUrl ?? undefined,
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<{
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    base64Data: string;
  } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState('');
  const [photoSettings, setPhotoSettings] = useState(false);
  const photoRequest = useRef(0);
  const photoPending = useRef(false);
  const [touched, setTouched] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useFocusEffect(
    useCallback(
      () => () => {
        photoRequest.current += 1;
        photoPending.current = false;
        setPhotoBusy(false);
      },
      [],
    ),
  );

  if (state.hydrating) {
    return (
      <AppScreen wide>
        <DashboardSkeleton cards={2} compactHeader />
      </AppScreen>
    );
  }

  if (!isAuthenticated) return <Redirect href="/auth/sign-in" />;

  const update = (patch: Partial<DemoProfile>) => {
    if ('avatarId' in patch && patch.avatarId) {
      setPendingPhoto(null);
    }
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const submit = async () => {
    if (photoPending.current || saving) return;
    setTouched(true);
    if (validateDisplayName(profile.displayName)) {
      input.current?.focus();
      return;
    }
    Keyboard.dismiss();
    setSaving(true);
    setSaveError('');
    try {
      let finalPhotoUrl: string | null = profile.photoUri ?? null;
      if (pendingPhoto && state.accessToken) {
        const uploaded = await roomieApi.uploadProofPhoto(state.accessToken, pendingPhoto);
        finalPhotoUrl = uploaded.url;
        setPendingPhoto(null);
      } else if (finalPhotoUrl && !/^https?:\/\//i.test(finalPhotoUrl)) {
        finalPhotoUrl = null;
      }
      await updateProfile({
        displayName: profile.displayName.trim(),
        avatarId: finalPhotoUrl ? null : (profile.avatarId ?? null),
        avatarBg: profile.backgroundColor ?? pastelColors[0].value,
        photoUrl: finalPhotoUrl,
      });
      router.replace('/household');
    } catch (err) {
      setSaveError(
        err instanceof RoomieApiError
          ? err.message
          : 'Could not save your profile. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditEmail = () => {
    editEmail();
    router.replace('/auth/sign-in');
  };

  const choosePhoto = async () => {
    if (photoPending.current) return;
    photoPending.current = true;
    const request = ++photoRequest.current;
    setPhotoBusy(true);
    setPhotoNotice('');
    setPhotoSettings(false);
    try {
      const result = await selectLocalPhoto({
        includeBase64: true,
        allowsEditing: true,
        maxDimension: 512,
      });
      if (photoRequest.current !== request) return;
      if (result.status === 'selected') {
        if (result.base64) {
          setPendingPhoto({
            mimeType: result.mimeType ?? 'image/jpeg',
            base64Data: result.base64,
          });
        }
        update({ photoUri: result.uri, avatarId: undefined });
      } else if (result.status === 'error') {
        setPhotoNotice(result.message);
        setPhotoSettings(Boolean(result.openSettings));
      }
    } catch {
      if (photoRequest.current === request) {
        setPhotoNotice('The photo picker could not open. Please try again.');
      }
    } finally {
      if (photoRequest.current === request) {
        photoPending.current = false;
        setPhotoBusy(false);
      }
    }
  };

  return (
    <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
      <AuthHeader
        title="Make yourself at home!"
        subtitle="What should your housemates call you?"
        onBack={handleEditEmail}
        backLabel="Switch email"
        compact
      />
      <Card style={authStyles.form}>
        <ProfilePreview profile={profile} />
        <View style={authStyles.group}>
          <SecondaryButton
            label={profile.photoUri ? 'Replace Photo' : 'Upload Photo'}
            loading={photoBusy}
            loadingLabel="Opening photos..."
            onPress={() => void choosePhoto()}
          />
          {profile.photoUri && (
            <TextButton
              label="Remove Photo"
              disabled={photoBusy}
              onPress={() => update({ photoUri: undefined })}
            />
          )}
          {Boolean(photoNotice) && (
            <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>
              {photoNotice}
            </Text>
          )}
          {photoSettings && Platform.OS !== 'web' && (
            <TextButton
              label="Open Settings"
              onPress={() => {
                void Linking.openSettings().catch(() =>
                  setPhotoNotice(
                    'Settings could not open. Open your device settings manually to allow photo access.',
                  ),
                );
              }}
            />
          )}
        </View>
        <TextField
          ref={input}
          label="Display name"
          placeholder="Your name or nickname"
          value={profile.displayName}
          onChangeText={(displayName) => update({ displayName })}
          onBlur={() => setTouched(true)}
          error={touched ? validateDisplayName(profile.displayName) : undefined}
          hint="2 to 80 characters. You can use a nickname."
          autoComplete="nickname"
          autoCapitalize="words"
          maxLength={80}
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
        <HumanAvatarPicker
          value={profile.avatarId}
          onChange={(avatarId) => update({ avatarId, photoUri: undefined })}
        />
        {profile.avatarId && (
          <TextButton label="Remove avatar" onPress={() => update({ avatarId: undefined })} />
        )}
        <PastelColorPicker
          value={profile.backgroundColor ?? pastelColors[0].value}
          onChange={(backgroundColor) => update({ backgroundColor })}
        />
        <PrimaryButton
          label="Save & Continue"
          loading={saving}
          loadingLabel="Saving profile..."
          disabled={photoBusy}
          onPress={() => void submit()}
        />
      </Card>
      <DemoRequestError message={saveError} />
    </AppScreen>
  );
}

export function DemoCompleteScreen() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Redirect href="/auth/sign-in" />;
  return <Redirect href="/household" />;
}
