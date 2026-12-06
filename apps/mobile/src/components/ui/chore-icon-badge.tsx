import { Image, type ImageProps } from 'expo-image';
import { Platform, StyleSheet, View } from 'react-native';

import { useRoomieTheme } from '@/theme';

const TRASH_ICON = require('../../../assets/images/roomie-clay-trash.png');
const SPONGE_ICON = require('../../../assets/images/roomie-clay-sponge.png');
const BATHROOM_ICON = require('../../../assets/images/roomie-clay-bathroom.png');
const TIDY_ICON = require('../../../assets/images/roomie-clay-tidy.png');
const FRIDGE_ICON = require('../../../assets/images/roomie-clay-fridge.png');
const BROOM_ICON = require('../../../assets/images/roomie-clay-broom.png');
const DUSTPAN_ICON = require('../../../assets/images/roomie-clay-dustpan.png');

export interface ChoreIconBadgeProps {
  title: string;
  size?: 'sm' | 'md' | 'lg';
}

interface ChoreVisual {
  source: ImageProps['source'];
  bg: string;
  border: string;
}

function resolveChoreVisual(title: string): ChoreVisual {
  const t = title.toLowerCase();
  if (t.includes('trash') || t.includes('recycl') || t.includes('garbage') || t.includes('bin')) {
    return { source: TRASH_ICON, bg: '#EEF8F1', border: '#D4ECDB' };
  }
  if (t.includes('fridge') || t.includes('refrigerat') || t.includes('deep clean')) {
    return { source: FRIDGE_ICON, bg: '#EDFBF4', border: '#C9F1DF' };
  }
  if (t.includes('sink') || t.includes('counter') || t.includes('dish') || t.includes('wipe') || t.includes('kitchen')) {
    return { source: SPONGE_ICON, bg: '#FFF9E6', border: '#F4E3AE' };
  }
  if (t.includes('bath') || t.includes('toilet') || t.includes('shower') || t.includes('restroom')) {
    return { source: BATHROOM_ICON, bg: '#F4F0FF', border: '#E0D5FA' };
  }
  if (t.includes('living') || t.includes('dining') || t.includes('tidy') || t.includes('sofa') || t.includes('table')) {
    return { source: TIDY_ICON, bg: '#FFF3EC', border: '#F7DBCA' };
  }
  if (t.includes('sweep') || t.includes('mop') || t.includes('floor') || t.includes('broom') || t.includes('balcony')) {
    return { source: BROOM_ICON, bg: '#FFF6E4', border: '#F2DFB6' };
  }
  return { source: DUSTPAN_ICON, bg: '#FAF6EC', border: '#EAE0CC' };
}

const SIZE_MAP = {
  sm: { box: 36, radius: 12, img: 28 },
  md: { box: 44, radius: 14, img: 36 },
  lg: { box: 52, radius: 16, img: 42 },
} as const;

const clayBadgeWebShadow =
  Platform.OS === 'web'
    ? ({
        boxShadow:
          '0px 4px 10px rgba(92, 74, 38, 0.08), inset 0px 2px 3px rgba(255, 255, 255, 0.9), inset 0px -2px 4px rgba(138, 114, 70, 0.08)',
      } as const)
    : undefined;

export function ChoreIconBadge({ title, size = 'md' }: ChoreIconBadgeProps) {
  const { colors, mode } = useRoomieTheme();
  const isDark = mode === 'dark';
  const visual = resolveChoreVisual(title);
  const dims = SIZE_MAP[size];

  return (
    <View
      style={[
        styles.badge,
        !isDark && clayBadgeWebShadow,
        {
          width: dims.box,
          height: dims.box,
          borderRadius: dims.radius,
          backgroundColor: isDark ? colors.pillBg : visual.bg,
          borderColor: isDark ? colors.pillBorder : visual.border,
        },
      ]}>
      <Image
        source={visual.source}
        style={{
          width: dims.img,
          height: dims.img,
          borderRadius: dims.radius - 4,
        }}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    overflow: 'hidden',
    flexShrink: 0,
  },
});
