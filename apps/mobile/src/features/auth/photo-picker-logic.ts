export type SupportedPhotoMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export type LocalPhotoResult =
  | {
      status: 'selected';
      uri: string;
      base64?: string;
      mimeType?: SupportedPhotoMimeType;
    }
  | { status: 'cancelled' }
  | { status: 'error'; message: string; openSettings?: boolean };

type PhotoPicker = {
  requestPermission?: () => Promise<{ granted: boolean; canAskAgain: boolean }>;
  launch: () => Promise<{
    canceled: boolean;
    assets:
      | {
          uri: string;
          type?: string | null;
          base64?: string | null;
          mimeType?: string | null;
        }[]
      | null;
  }>;
};

function normalizeMimeType(raw?: string | null): SupportedPhotoMimeType {
  if (raw === 'image/png' || raw === 'image/webp' || raw === 'image/jpeg') {
    return raw;
  }
  return 'image/jpeg';
}

export async function chooseLocalPhoto({
  requestPermission,
  launch,
}: PhotoPicker): Promise<LocalPhotoResult> {
  try {
    if (requestPermission) {
      const permission = await requestPermission();
      if (!permission.granted) {
        return {
          status: 'error',
          openSettings: !permission.canAskAgain,
          message: permission.canAskAgain
            ? 'Photo access was not allowed. Try Upload Photo again to allow access. Your current selection is unchanged.'
            : 'Photo access is turned off. Open Settings to allow photo access, then try again. Your current selection is unchanged.',
        };
      }
    }
    const result = await launch();
    if (result.canceled) return { status: 'cancelled' };
    const asset = result.assets?.[0];
    if (
      !asset ||
      (asset.type && asset.type !== 'image') ||
      !/^(file:\/\/|content:\/\/|blob:|data:image\/)/.test(asset.uri)
    ) {
      return {
        status: 'error',
        message:
          'That photo could not be selected. Choose another image. Your current selection is unchanged.',
      };
    }

    if (asset.base64) {
      return {
        status: 'selected',
        uri: asset.uri,
        base64: asset.base64,
        mimeType: normalizeMimeType(asset.mimeType),
      };
    }

    return { status: 'selected', uri: asset.uri };
  } catch (cause) {
    const denied =
      cause instanceof Error && /permission|denied|not authorized/i.test(cause.message);
    return denied
      ? {
          status: 'error',
          openSettings: true,
          message:
            'Photo access was denied. Check photo permissions in Settings and try again. Your current selection is unchanged.',
        }
      : {
          status: 'error',
          message: 'The photo picker could not open. Please try again. Your current selection is unchanged.',
        };
  }
}
