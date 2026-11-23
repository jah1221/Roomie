import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { chooseLocalPhoto } from './photo-picker-logic';

export function selectLocalPhoto() {
  return chooseLocalPhoto({
    // Android uses the system photo picker. Web must open it in the original user gesture.
    requestPermission: Platform.OS === 'ios' ? () => ImagePicker.requestMediaLibraryPermissionsAsync() : undefined,
    launch: () => ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85,
      base64: false, exif: false,
    }),
  });
}
