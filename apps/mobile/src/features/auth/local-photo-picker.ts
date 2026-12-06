import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { chooseLocalPhoto, type LocalPhotoResult } from './photo-picker-logic';

export interface SelectLocalPhotoOptions {
  includeBase64?: boolean;
  allowsEditing?: boolean;
  maxDimension?: number;
}

async function compressWebPhotoToJpeg(
  uri: string,
  maxDimension = 1400,
  quality = 0.82,
): Promise<{ uri: string; base64: string; mimeType: 'image/jpeg' } | null> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width || 1;
        const srcH = img.naturalHeight || img.height || 1;
        const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx === -1) {
          resolve(null);
          return;
        }
        resolve({
          uri: dataUrl,
          base64: dataUrl.slice(commaIdx + 1),
          mimeType: 'image/jpeg',
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = uri;
  });
}

async function postProcessWebSelection(
  result: LocalPhotoResult,
  includeBase64: boolean,
  maxDimension: number,
): Promise<LocalPhotoResult> {
  if (result.status !== 'selected' || Platform.OS !== 'web' || !includeBase64) {
    return result;
  }
  const compressed = await compressWebPhotoToJpeg(result.uri, maxDimension);
  if (compressed) {
    return {
      status: 'selected',
      uri: compressed.uri,
      base64: compressed.base64,
      mimeType: compressed.mimeType,
    };
  }
  // Fallback: if URI is already a data URL, extract pure base64 & real mimeType
  const dataMatch = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(result.uri);
  if (dataMatch) {
    return {
      status: 'selected',
      uri: result.uri,
      mimeType: dataMatch[1].toLowerCase() as 'image/jpeg' | 'image/png' | 'image/webp',
      base64: dataMatch[2],
    };
  }
  return result;
}

export async function selectLocalPhoto(options: SelectLocalPhotoOptions = {}) {
  const includeBase64 = options.includeBase64 ?? false;
  const allowsEditing = options.allowsEditing ?? true;
  const maxDimension = options.maxDimension ?? 1400;

  const picked = await chooseLocalPhoto({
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

  return postProcessWebSelection(picked, includeBase64, maxDimension);
}

export async function takeLocalPhoto(options: SelectLocalPhotoOptions = {}) {
  const includeBase64 = options.includeBase64 ?? false;
  const allowsEditing = options.allowsEditing ?? false;
  const maxDimension = options.maxDimension ?? 1400;

  const picked = await chooseLocalPhoto({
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

  return postProcessWebSelection(picked, includeBase64, maxDimension);
}
