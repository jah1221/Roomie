import { Redirect, router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, AppScreen, PrimaryButton, RoomieMark, SecondaryButton, TextButton, TextField } from '@/components/ui';
import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';
import { avatarOptions, validateDisplayName, type DemoAvatar } from './auth-logic';
import { DemoNotice, authStyles } from './auth-shared';
import { useDemoAuth } from './demo-auth-context';

export function ProfileSetupScreen() {
  const { colors } = useRoomieTheme();
  const { state, dispatch } = useDemoAuth();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<DemoAvatar>();
  const [touched, setTouched] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  if (state.stage === 'email') return <Redirect href="/auth/sign-in" />;
  if (state.stage === 'verification') return <Redirect href="/auth/verify" />;
  if (state.stage === 'complete') return <Redirect href="/auth/complete" />;
  const submit = () => {
    setTouched(true);
    if (validateDisplayName(name)) { input.current?.focus(); return; }
    Keyboard.dismiss();
    dispatch({ type: 'finish', profile: { displayName: name, avatar } });
    router.replace('/auth/complete');
  };
  const edit = () => { dispatch({ type: 'edit' }); router.replace('/auth/sign-in'); };
  return <AppScreen keyboardAvoiding contentContainerStyle={authStyles.screen}>
    <AppHeader title="Make yourself at home" subtitle="What should your housemates call you?" onBack={edit} backLabel="Edit email" />
    <DemoNotice />
    <View style={[styles.avatar, { backgroundColor: avatar ? palette[avatar] : colors.card, borderColor: colors.border }]}
      accessible accessibilityLabel={avatar ? `${avatar} avatar preview` : 'No avatar selected'}>
      <Text style={[typography.display, { color: avatar ? palette.charcoal : colors.text }]}>{Array.from(name.trim())[0]?.toUpperCase() || 'R'}</Text>
    </View>
    <TextField ref={input} label="Display name" value={name} onChangeText={setName}
      onBlur={() => setTouched(true)} error={touched ? validateDisplayName(name) : undefined}
      hint="2 to 80 characters. You can use a nickname." autoComplete="nickname" autoCapitalize="words"
      maxLength={80} returnKeyType="done" onSubmitEditing={submit} />
    <View style={authStyles.group}>
      <Text style={[typography.label, { color: colors.text }]}>Choose an avatar color, optional</Text>
      <View style={styles.options}>
        {avatarOptions.map((option) => <SecondaryButton key={option} label={option[0].toUpperCase() + option.slice(1)}
          accessibilityLabel={`${option} avatar`} accessibilityState={{ selected: avatar === option }}
          aria-pressed={avatar === option} onPress={() => setAvatar(option)}
          style={[styles.option, { borderColor: avatar === option ? colors.focus : colors.inputBorder }]} />)}
      </View>
      {avatar !== undefined && <TextButton label="Remove avatar" onPress={() => setAvatar(undefined)} />}
    </View>
    <PrimaryButton label="Continue" onPress={submit} />
    <Text style={[typography.supporting, { color: colors.textSecondary }]}>Your demo profile stays in memory and clears when you restart the preview.</Text>
  </AppScreen>;
}

export function DemoCompleteScreen() {
  const { state, dispatch } = useDemoAuth();
  if (state.stage === 'email') return <Redirect href="/auth/sign-in" />;
  if (state.stage === 'verification') return <Redirect href="/auth/verify" />;
  if (state.stage === 'profile') return <Redirect href="/auth/profile" />;
  return <AppScreen contentContainerStyle={authStyles.screen}>
    <RoomieMark size={160} />
    <AppHeader title={`You're all set, ${state.profile?.displayName}!`} subtitle="Your Phase 2 preview is complete." />
    <DemoNotice />
    <PrimaryButton label="Back to welcome" onPress={() => { dispatch({ type: 'reset' }); router.replace('/'); }} />
    <SecondaryButton label="Restart demo" onPress={() => { dispatch({ type: 'reset' }); router.replace('/auth/sign-in'); }} />
  </AppScreen>;
}

const styles = StyleSheet.create({
  avatar: { width: 96, height: 96, borderRadius: radii.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: { flexGrow: 1 },
});
