import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { chooseLocalPhoto } from './photo-picker-logic';

export interface SelectLocalPhotoOptions {
  includeBase64?: boolean;
  allowsEditing?: boolean;
}

export function selectLocalPhoto(options: SelectLocalPhotoOptions = {}) {
  const includeBase64 = options.includeBase64 ?? false;
  const allowsEditing = options.allowsEditing ?? true;

  return chooseLocalPhoto({
    // Android uses the system photo picker. Web must open it in the original user gesture.
    requestPermission:
      Platform.OS === 'ios' ? () => ImagePicker.requestMediaLibraryPermissionsAsync() : undefined,
    launch: () =>
      ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing,
        ...(allowsEditing ? { aspect: [1, 1] as [number, number] } : {}),
        quality: includeBase64 ? 0.7 : 0.85,
        base64: includeBase64,
        exif: false,
      }),
  });
}

export function takeLocalPhoto(options: SelectLocalPhotoOptions = {}) {
  const includeBase64 = options.includeBase64 ?? false;
  const allowsEditing = options.allowsEditing ?? false;

  return chooseLocalPhoto({
    requestPermission:
      Platform.OS === 'web' ? undefined : () => ImagePicker.requestCameraPermissionsAsync(),
    launch: () =>
      ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing,
        ...(allowsEditing ? { aspect: [1, 1] as [number, number] } : {}),
        quality: includeBase64 ? 0.7 : 0.85,
        base64: includeBase64,
        exif: false,
      }),
  });
}
