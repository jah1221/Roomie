import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import type { AvatarId } from '@/features/auth/auth-logic';
import { avatarImages } from '@/features/auth/avatar-assets';
import { palette, typography } from '@/theme';

const webPillShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0 6px 14px rgba(139, 115, 85, 0.12), inset 0 2px 3px rgba(255, 255, 255, 0.92)',
      } as object)
    : undefined;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'R'
  );
}

export function UserAvatar({
  displayName,
  avatarId,
  avatarBg,
  photoUrl,
  size = 44,
}: {
  displayName: string;
  avatarId?: string | null;
  avatarBg?: string | null;
  photoUrl?: string | null;
  size?: number;
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => setPhotoFailed(false), [photoUrl]);
  useEffect(() => setAvatarFailed(false), [avatarId]);

  const avatarSource =
    avatarId && avatarId in avatarImages ? avatarImages[avatarId as AvatarId] : null;
  const bg = avatarBg || palette.yellow;

  return (
    <View
      style={[
        styles.outer,
        webPillShadow,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
        },
      ]}>
      <View style={[styles.inner, { borderRadius: size / 2 }]}>
        {photoUrl && !photoFailed ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.img}
            onError={() => setPhotoFailed(true)}
            accessibilityLabel={`${displayName} photo`}
          />
        ) : avatarSource && !avatarFailed ? (
          <Image
            source={avatarSource}
            style={styles.img}
            onError={() => setAvatarFailed(true)}
            accessibilityLabel={`${displayName} avatar`}
          />
        ) : (
          <Text style={[typography.label, { color: palette.charcoal }]}>
            {getInitials(displayName)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8B7355',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  inner: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  img: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
});
