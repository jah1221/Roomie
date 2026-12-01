import { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';
import {
  humanAvatars,
  pastelColors,
  type AvatarId,
  type DemoProfile,
  type PastelColor,
} from './auth-logic';
import { avatarImages } from './avatar-assets';

export function ProfilePreview({ profile }: { profile: DemoProfile }) {
  const { colors } = useRoomieTheme();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [profile.photoUri, profile.avatarId]);
  const avatar = humanAvatars.find((item) => item.id === profile.avatarId);

  return (
    <View style={styles.previewGroup}>
      <View
        testID="profile-preview"
        accessibilityLabel="Live profile preview"
        accessible
        style={[
          styles.preview,
          {
            backgroundColor: profile.backgroundColor ?? pastelColors[0].value,
            borderColor: '#FFFFFF',
          },
        ]}>
        <View style={styles.crop}>
          {profile.photoUri && !failed ? (
            <Image
              testID="local-photo-preview"
              source={{ uri: profile.photoUri }}
              style={styles.photo}
              onError={() => setFailed(true)}
              accessible={false}
            />
          ) : avatar && !failed ? (
            <Image
              testID="human-avatar-preview"
              source={avatarImages[avatar.id]}
              style={styles.photo}
              onError={() => setFailed(true)}
              accessible={false}
            />
          ) : (
            <Text style={[typography.display, styles.center, { color: palette.charcoal }]}>
              {Array.from(profile.displayName.trim())[0]?.toUpperCase() || 'R'}
            </Text>
          )}
        </View>
      </View>
      {failed && (
        <Text accessibilityRole="alert" style={[typography.supporting, { color: colors.error }]}>
          {profile.photoUri
            ? 'This local photo is no longer available. Replace or remove it.'
            : 'This portrait could not load. Choose another avatar.'}
        </Text>
      )}
    </View>
  );
}

export function HumanAvatarPicker({
  value,
  onChange,
}: {
  value?: AvatarId;
  onChange: (value: AvatarId) => void;
}) {
  const { colors } = useRoomieTheme();

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[typography.label, { color: colors.text }]}>
        Avatar (optional)
      </Text>

      <View style={styles.avatarGrid}>
        {humanAvatars.map((avatar) => (
          <View key={avatar.id} style={styles.avatarCell}>
            <AvatarChoice
              label={avatar.label}
              source={avatarImages[avatar.id]}
              selected={value === avatar.id}
              onPress={() => onChange(avatar.id)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function AvatarChoice({
  label,
  source,
  selected,
  onPress,
}: {
  label: string;
  source: ImageSourcePropType;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useRoomieTheme();
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.avatarRing,
        {
          borderColor: selected || focused ? palette.yellow : '#ECE6DA',
          backgroundColor: selected ? '#FFF8E0' : colors.page,
        },
        pressed && styles.pressed,
      ]}>
      <View style={styles.avatarCircle}>
        <Image
          testID="human-avatar-thumbnail"
          source={source}
          style={styles.photo}
          accessible={false}
        />
      </View>
    </Pressable>
  );
}

export function PastelColorPicker({
  value,
  onChange,
}: {
  value: PastelColor;
  onChange: (value: PastelColor) => void;
}) {
  const { colors } = useRoomieTheme();
  const selected = pastelColors.find((color) => color.value === value) ?? pastelColors[0];

  return (
    <View style={styles.group}>
      <View style={styles.labelRow}>
        <Text accessibilityRole="header" style={[typography.label, { color: colors.text }]}>
          Background color
        </Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>{selected.label}</Text>
      </View>

      <View testID="pastel-wheel" style={styles.swatchRow}>
        {pastelColors.map((color) => {
          const isSelected = value === color.value;
          return (
            <Pressable
              key={color.value}
              accessibilityRole="radio"
              accessibilityLabel={color.label}
              accessibilityState={{ checked: isSelected }}
              aria-checked={isSelected}
              onPress={() => onChange(color.value)}
              style={({ pressed }) => [
                styles.swatchCircle,
                {
                  backgroundColor: color.value,
                  borderColor: isSelected ? palette.charcoal : 'rgba(36, 36, 36, 0.14)',
                  borderWidth: isSelected ? 2.5 : 1.5,
                },
                pressed && styles.pressed,
              ]}>
              {isSelected && (
                <Text style={[typography.label, { color: palette.charcoal }]}>✓</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  center: { textAlign: 'center' },
  previewGroup: { alignItems: 'center', gap: spacing.xs },
  preview: {
    width: 96,
    height: 96,
    padding: 5,
    borderRadius: radii.pill,
    borderWidth: 3,
    shadowColor: '#8B7355',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  crop: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', height: '100%', resizeMode: 'cover' },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
    paddingVertical: 4,
  },
  avatarCell: {
    width: '25%',
    alignItems: 'center',
  },
  avatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2.5,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    overflow: 'hidden',
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  swatchCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
});
