import type { ImageSourcePropType } from 'react-native';

import type { AvatarId } from './auth-logic';

// Static requires let Metro include every portrait in Expo Go and native exports.
export const avatarImages = {
  'male-01': require('@/assets/images/avatars/male-01.png'),
  'male-02': require('@/assets/images/avatars/male-02.png'),
  'male-03': require('@/assets/images/avatars/male-03.png'),
  'male-04': require('@/assets/images/avatars/male-04.png'),
  'male-05': require('@/assets/images/avatars/male-05.png'),
  'male-06': require('@/assets/images/avatars/male-06.png'),
  'female-01': require('@/assets/images/avatars/female-01.png'),
  'female-02': require('@/assets/images/avatars/female-02.png'),
  'female-03': require('@/assets/images/avatars/female-03.png'),
  'female-04': require('@/assets/images/avatars/female-04.png'),
  'female-05': require('@/assets/images/avatars/female-05.png'),
  'female-06': require('@/assets/images/avatars/female-06.png'),
} satisfies Record<AvatarId, ImageSourcePropType>;
