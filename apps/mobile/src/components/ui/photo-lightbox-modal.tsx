import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radii, spacing, typography } from '@/theme';

export type PhotoLightboxProps = {
  visible: boolean;
  uri: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
};

export function PhotoLightboxModal({
  visible,
  uri,
  title,
  subtitle,
  onClose,
}: PhotoLightboxProps) {
  if (!uri) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <View style={styles.textWrap}>
              {Boolean(title) && (
                <Text style={[typography.heading, { color: palette.cream }]}>{title}</Text>
              )}
              {Boolean(subtitle) && (
                <Text style={[typography.caption, { color: '#D6D1C7' }]}>{subtitle}</Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
              onPress={onClose}
              style={styles.closeBtn}>
              <Text style={[typography.caption, { color: palette.charcoal }]}>Close</Text>
            </Pressable>
          </View>
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="contain"
            accessibilityLabel={title ? `Full proof photo for ${title}` : 'Full proof photo'}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 19, 17, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 680,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  textWrap: { flex: 1, gap: 2 },
  closeBtn: {
    backgroundColor: palette.yellow,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  image: {
    width: '100%',
    height: 440,
    borderRadius: radii.card,
    backgroundColor: '#11100E',
  },
});
