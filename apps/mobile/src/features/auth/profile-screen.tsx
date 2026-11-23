import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Linking, Platform, Text, TextInput, View } from 'react-native';

import { AppScreen, Card, PrimaryButton, SecondaryButton, TextButton, TextField } from '@/components/ui';
import { typography, useRoomieTheme } from '@/theme';
import { pastelColors, validateDisplayName, type DemoProfile } from './auth-logic';
import { AuthHeader, DemoNotice, authStyles } from './auth-shared';
import { useDemoAuth } from './demo-auth-context';
import { HumanAvatarPicker, PastelColorPicker, ProfilePreview } from './profile-customization';
import { selectLocalPhoto } from './local-photo-picker';

export function ProfileSetupScreen() {
  const { colors } = useRoomieTheme();
  const { state, dispatch } = useDemoAuth();
  const profile: DemoProfile = { displayName: '', backgroundColor: pastelColors[0].value, ...state.profileDraft };
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState('');
  const [photoSettings, setPhotoSettings] = useState(false);
  const photoRequest = useRef(0);
  const photoPending = useRef(false);
  const [touched, setTouched] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useFocusEffect(useCallback(() => () => {
    photoRequest.current += 1; photoPending.current = false; setPhotoBusy(false);
  }, []));
  if (state.stage === 'email') return <Redirect href="/auth/sign-in" />;
  if (state.stage === 'verification') return <Redirect href="/auth/verify" />;
  if (state.stage === 'complete') return <Redirect href="/auth/complete" />;
  const submit = () => {
    if (photoPending.current) return;
    setTouched(true);
    if (validateDisplayName(profile.displayName)) { input.current?.focus(); return; }
    Keyboard.dismiss();
    dispatch({ type: 'finish', profile });
    router.replace('/auth/complete');
  };
  const edit = () => { dispatch({ type: 'edit' }); router.replace('/auth/sign-in'); };
  const update = (patch: Partial<DemoProfile>) => dispatch({ type: 'updateProfile', patch });
  const choosePhoto = async () => {
    if (photoPending.current) return;
    photoPending.current = true;
    const request = ++photoRequest.current;
    setPhotoBusy(true); setPhotoNotice(''); setPhotoSettings(false);
    try {
      const result = await selectLocalPhoto();
      if (photoRequest.current !== request) return;
      if (result.status === 'selected') update({ photoUri: result.uri, avatarId: undefined });
      else if (result.status === 'error') { setPhotoNotice(result.message); setPhotoSettings(Boolean(result.openSettings)); }
    } catch {
      if (photoRequest.current === request) setPhotoNotice('The photo picker could not open. Please try again.');
    } finally {
      if (photoRequest.current === request) { photoPending.current = false; setPhotoBusy(false); }
    }
  };
  return <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
    <AuthHeader title="Make yourself at home!" subtitle="What should your housemates call you?" onBack={edit} backLabel="Edit email" />
    <Card style={authStyles.form}>
      <ProfilePreview profile={profile} />
      <View style={authStyles.group}>
        <SecondaryButton label={profile.photoUri ? 'Replace Photo' : 'Upload Photo'}
          loading={photoBusy} loadingLabel="Opening photos..." onPress={() => void choosePhoto()} />
        {profile.photoUri && <TextButton label="Remove Photo" disabled={photoBusy} onPress={() => update({ photoUri: undefined })} />}
        {Boolean(photoNotice) && <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>{photoNotice}</Text>}
        {photoSettings && Platform.OS !== 'web' && <TextButton label="Open Settings" onPress={() => {
          void Linking.openSettings().catch(() => setPhotoNotice('Settings could not open. Open your device settings manually to allow photo access.'));
        }} />}
        <Text style={[typography.supporting, authStyles.center, { color: colors.textSecondary }]}>Photos stay local to this demo. Nothing is uploaded.</Text>
      </View>
      <TextField ref={input} label="Display name" placeholder="Your name or nickname" value={profile.displayName}
        onChangeText={(displayName) => update({ displayName })}
        onBlur={() => setTouched(true)} error={touched ? validateDisplayName(profile.displayName) : undefined}
        hint="2 to 80 characters. You can use a nickname." autoComplete="nickname" autoCapitalize="words"
        maxLength={80} returnKeyType="done" onSubmitEditing={submit} />
      <HumanAvatarPicker value={profile.avatarId} onChange={(avatarId) => update({ avatarId, photoUri: undefined })} />
      {profile.avatarId && <TextButton label="Remove avatar" onPress={() => update({ avatarId: undefined })} />}
      <PastelColorPicker value={profile.backgroundColor ?? pastelColors[0].value} onChange={(backgroundColor) => update({ backgroundColor })} />
      <PrimaryButton label="Continue" disabled={photoBusy} onPress={submit} />
    </Card>
    <Text style={[typography.supporting, authStyles.center, { color: colors.textSecondary }]}>Your demo profile stays in memory and clears when you restart the preview.</Text>
    <DemoNotice />
  </AppScreen>;
}

export function DemoCompleteScreen() {
  const { state, dispatch } = useDemoAuth();
  if (state.stage === 'email') return <Redirect href="/auth/sign-in" />;
  if (state.stage === 'verification') return <Redirect href="/auth/verify" />;
  if (state.stage === 'profile') return <Redirect href="/auth/profile" />;
  return <AppScreen contentContainerStyle={authStyles.screen}>
    <AuthHeader title={`You're all set, ${state.profile?.displayName}!`} subtitle="Your Phase 2 preview is complete." />
    {state.profile && <ProfilePreview profile={state.profile} />}
    <DemoNotice />
    <PrimaryButton label="Back to welcome" onPress={() => { dispatch({ type: 'reset' }); router.replace('/'); }} />
    <SecondaryButton label="Restart demo" onPress={() => { dispatch({ type: 'reset' }); router.replace('/auth/sign-in'); }} />
  </AppScreen>;
}
