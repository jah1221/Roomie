import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';
import { humanAvatars, pastelColors, type DemoProfile, type PastelColor, type AvatarId } from './auth-logic';
import { avatarImages } from './avatar-assets';

export function ProfilePreview({ profile }: { profile: DemoProfile }) {
  const { colors } = useRoomieTheme();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [profile.photoUri, profile.avatarId]);
  const avatar = humanAvatars.find((item) => item.id === profile.avatarId);
  return <View style={styles.previewGroup}>
    <View testID="profile-preview" accessibilityLabel="Live profile preview" accessible
      style={[styles.preview, { backgroundColor: profile.backgroundColor ?? pastelColors[0].value, borderColor: colors.inputBorder }]}>
      <View style={styles.crop}>
        {profile.photoUri && !failed ? <Image testID="local-photo-preview" source={{ uri: profile.photoUri }} style={styles.photo}
          onError={() => setFailed(true)} accessible={false} />
          : avatar && !failed ? <Image testID="human-avatar-preview" source={avatarImages[avatar.id]} style={styles.photo}
            onError={() => setFailed(true)} accessible={false} />
          : <Text style={[typography.display, styles.center, { color: palette.charcoal }]}>
            {Array.from(profile.displayName.trim())[0]?.toUpperCase() || 'R'}
          </Text>}
      </View>
    </View>
    {failed && <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>
      {profile.photoUri ? 'This local photo is no longer available. Replace or remove it.' : 'This portrait could not load. Choose another avatar.'}
    </Text>}
  </View>;
}

export function HumanAvatarPicker({ value, onChange }: { value?: AvatarId; onChange: (value: AvatarId) => void }) {
  const { colors } = useRoomieTheme();
  const [width, setWidth] = useState(0);
  return <View style={styles.group}>
    <Text accessibilityRole="header" style={[typography.label, { color: colors.text }]}>Choose an avatar, optional</Text>
    <Text style={[typography.supporting, { color: colors.textSecondary }]}>
      Choose one of twelve clay portraits, or use your own photo.
    </Text>
    <View style={styles.avatarGrid} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {humanAvatars.map((avatar) => <AvatarChoice key={avatar.id} label={avatar.label} source={avatarImages[avatar.id]} selected={value === avatar.id}
        columns={width >= 300 ? 3 : 2} onPress={() => onChange(avatar.id)} />)}
    </View>
  </View>;
}

function AvatarChoice({ label, source, selected, columns, onPress }: {
  label: string; source: ImageSourcePropType; selected: boolean; columns: number; onPress: () => void;
}) {
  const { colors } = useRoomieTheme();
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ selected }} aria-pressed={selected} onPress={onPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.avatarChoice, { flexBasis: columns === 3 ? '30%' : '45%',
      backgroundColor: pressed ? colors.secondaryPressed : colors.card,
      borderColor: selected || focused ? colors.focus : colors.inputBorder }]}>
    <View style={[styles.thumbnail, { backgroundColor: colors.page }]}>
      <Image testID="human-avatar-thumbnail" source={source} style={styles.photo} accessible={false} />
    </View>
    <Text style={[typography.label, styles.center, { color: colors.text }]}>{label}</Text>
    {selected && <Text style={[typography.caption, { color: colors.text }]}>Selected</Text>}
  </Pressable>;
}

export function PastelColorPicker({ value, onChange }: { value: PastelColor; onChange: (value: PastelColor) => void }) {
  const { colors } = useRoomieTheme();
  const [diameter, setDiameter] = useState(192);
  const selected = pastelColors.find((color) => color.value === value)!;
  const radius = Math.max(0, (diameter - 48) / 2 - spacing.xs);
  return <View style={styles.group}>
    <Text accessibilityRole="header" style={[typography.label, { color: colors.text }]}>Pastel background</Text>
    <Text style={[typography.supporting, { color: colors.textSecondary }]}>Choose a color from the wheel or the presets. Your avatar or photo stays selected.</Text>
    <View testID="pastel-wheel" style={[styles.wheel, { borderColor: colors.border }]}
      onLayout={(event) => setDiameter(event.nativeEvent.layout.width)}>
      <View pointerEvents="none" style={styles.wheelCenter}>
        <Text style={[typography.caption, styles.center, { color: colors.textSecondary }]}>Selected</Text>
        <Text style={[typography.supporting, styles.center, { color: colors.text }]}>{selected.label}</Text>
      </View>
      {pastelColors.map((color, index) => {
        const angle = index * Math.PI / 3 - Math.PI / 2;
        return <ColorChoice key={color.value} label={`Color wheel: ${color.label}`} color={color.value}
          selected={value === color.value} onPress={() => onChange(color.value)}
          position={{ left: diameter / 2 - 24 + Math.cos(angle) * radius, top: diameter / 2 - 24 + Math.sin(angle) * radius }} />;
      })}
    </View>
    <View style={styles.swatches}>
      {pastelColors.map((color) => <ColorChoice key={color.value} label={color.label} color={color.value}
        selected={value === color.value} onPress={() => onChange(color.value)} />)}
    </View>
  </View>;
}

function ColorChoice({ label, color, selected, onPress, position }: {
  label: string; color: PastelColor; selected: boolean; onPress: () => void; position?: { left: number; top: number };
}) {
  const { colors } = useRoomieTheme();
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }} aria-checked={selected}
    onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={[position ? styles.wheelSwatch : styles.preset, position, {
      backgroundColor: position ? color : colors.card,
      borderColor: selected || focused ? colors.focus : colors.inputBorder,
    }]}>
    {position ? <Text style={[typography.label, { color: palette.charcoal }]}>{selected ? '✓' : ''}</Text>
      : <>
        <View accessible={false} style={[styles.colorDot, { backgroundColor: color }]} />
        <Text style={[typography.supporting, styles.presetLabel, { color: colors.text }]}>{label}{selected ? '\nSelected' : ''}</Text>
      </>}
  </Pressable>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  center: { textAlign: 'center' },
  previewGroup: { alignItems: 'center', gap: spacing.sm },
  preview: { width: 128, height: 128, padding: spacing.sm, borderRadius: radii.pill, borderWidth: 1 },
  crop: { flex: 1, overflow: 'hidden', borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%', resizeMode: 'cover' },
  thumbnail: { width: 72, height: 72, maxWidth: '100%', overflow: 'hidden', borderRadius: radii.pill },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  avatarChoice: { flexGrow: 1, minHeight: 100, borderWidth: 2, borderRadius: radii.control, padding: spacing.sm, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  wheel: { width: 192, maxWidth: '100%', aspectRatio: 1, alignSelf: 'center', borderWidth: 1, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  wheelCenter: { width: 88, alignItems: 'center' },
  wheelSwatch: { position: 'absolute', width: 48, height: 48, borderWidth: 2, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preset: { flexBasis: '45%', flexGrow: 1, minHeight: 56, padding: spacing.sm, borderRadius: radii.control, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  presetLabel: { flex: 1 },
  colorDot: { width: 20, height: 20, borderRadius: radii.pill, borderWidth: 1, borderColor: palette.charcoal },
});
