import { Platform, Share } from 'react-native';

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (window.navigator?.clipboard?.writeText) {
        await window.navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to execCommand fallback (e.g., non-HTTPS LAN IP)
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }

  return false;
}

export async function shareInviteCode(unitName: string, inviteCode: string): Promise<'copied' | 'shared' | 'dismissed'> {
  const message = `Join "${unitName}" on Roomie using invite code: ${inviteCode}`;

  if (Platform.OS === 'web') {
    const copied = await copyTextToClipboard(inviteCode);
    if (copied) return 'copied';
    if (typeof window !== 'undefined' && typeof window.navigator?.share === 'function') {
      try {
        await window.navigator.share({ title: `Join ${unitName} on Roomie`, text: message });
        return 'shared';
      } catch {
        return 'dismissed';
      }
    }
    return 'dismissed';
  }

  try {
    await Share.share({ message });
    return 'shared';
  } catch {
    return 'dismissed';
  }
}
