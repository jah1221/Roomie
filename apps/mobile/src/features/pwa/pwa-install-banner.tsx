import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radii, spacing, typography, useRoomieTheme } from '@/theme';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'roomie_pwa_banner_dismissed';

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || iosStandalone);
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  return isIos && isSafari;
}

export function PwaInstallBanner() {
  const { colors } = useRoomieTheme();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    // Register service worker for PWA installability
    if ('serviceWorker' in window.navigator) {
      window.navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    if (isStandaloneMode()) return;

    try {
      if (window.sessionStorage?.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // Ignore storage errors
    }

    setDismissed(false);

    if (isIosSafari()) {
      setShowIosGuide(true);
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setShowIosGuide(false);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosGuide(false);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (Platform.OS !== 'web' || dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage?.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDismissed(true);
      }
      setDeferredPrompt(null);
    } catch {
      // User cancelled or browser blocked prompt
    } finally {
      setInstalling(false);
    }
  };

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <View style={[styles.banner, { backgroundColor: colors.card, borderColor: palette.yellow }]}>
        <View style={styles.textWrap}>
          <Text style={[typography.label, { color: colors.text }]}>Add Roomie to Home Screen</Text>
          {deferredPrompt ? (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Install Roomie for full-screen access with one tap.
            </Text>
          ) : (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              In Safari, tap Share (↑) then &ldquo;Add to Home Screen&rdquo; for the full app experience.
            </Text>
          )}
        </View>

        <View style={styles.actions}>
          {deferredPrompt && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleInstall()}
              style={[styles.installButton, { backgroundColor: palette.yellow }]}>
              <Text style={[typography.caption, styles.installLabel]}>
                {installing ? 'Opening...' : 'Install'}
              </Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={handleDismiss}
            style={[styles.dismissButton, { borderColor: colors.border }]}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {deferredPrompt ? 'Later' : 'Got it'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.lg,
    alignItems: 'center',
    zIndex: 100,
  },
  banner: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1.5,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  installButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  installLabel: {
    color: palette.charcoal,
    fontWeight: '700',
  },
  dismissButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
