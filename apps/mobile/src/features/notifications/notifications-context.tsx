import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { roomieApi } from '@/services/api-client';

export interface AppNotification {
  id: string;
  userId: string;
  householdId: string | null;
  type: string;
  title: string;
  body: string;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
}

export type BrowserAlertPermission = 'default' | 'granted' | 'denied' | 'unsupported';

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  liveToast: AppNotification | null;
  browserAlertsPermission: BrowserAlertPermission;
  dismissToast: () => void;
  enableBrowserAlerts: () => Promise<BrowserAlertPermission>;
  refreshNotifications: () => Promise<void>;
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

function readBrowserPermission(): BrowserAlertPermission {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission as BrowserAlertPermission;
}

function showBrowserOsNotification(item: AppNotification) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  if (window.Notification.permission !== 'granted') return;

  const opts: NotificationOptions = {
    body: item.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: item.id,
  };

  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    void navigator.serviceWorker.ready
      .then((reg) => reg.showNotification(item.title, opts))
      .catch(() => {
        try {
          new window.Notification(item.title, opts);
        } catch {
          // Ignore browser restrictions
        }
      });
    return;
  }

  try {
    new window.Notification(item.title, opts);
  } catch {
    // Ignore browser restrictions
  }
}

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { state: authState } = useAuth();
  const token = authState.accessToken;

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [liveToast, setLiveToast] = useState<AppNotification | null>(null);
  const [browserAlertsPermission, setBrowserAlertsPermission] = useState<BrowserAlertPermission>(
    () => readBrowserPermission(),
  );

  const seenIdsRef = useRef<Set<string>>(new Set());
  const hasLoadedInitialRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setLiveToast(null);
  }, []);

  const triggerToast = useCallback(
    (item: AppNotification) => {
      dismissToast();
      setLiveToast(item);
      toastTimerRef.current = setTimeout(() => {
        setLiveToast(null);
        toastTimerRef.current = null;
      }, 5000);
    },
    [dismissToast],
  );

  const refreshNotifications = useCallback(async () => {
    if (!token) {
      dismissToast();
      setNotifications([]);
      seenIdsRef.current.clear();
      hasLoadedInitialRef.current = false;
      return;
    }

    setLoading(true);
    try {
      const res = await roomieApi.listNotifications(token);
      const list = res.notifications ?? [];
      setNotifications(list);

      if (!hasLoadedInitialRef.current) {
        for (const item of list) seenIdsRef.current.add(item.id);
        hasLoadedInitialRef.current = true;
      } else {
        const newlyArrived = list.filter((item) => !item.readAt && !seenIdsRef.current.has(item.id));
        for (const item of list) seenIdsRef.current.add(item.id);
        if (newlyArrived.length > 0) {
          const latest = newlyArrived[0];
          triggerToast(latest);
          showBrowserOsNotification(latest);
        }
      }
    } catch {
      // Keep previous notifications on transient network error
    } finally {
      setLoading(false);
    }
  }, [token, triggerToast]);

  useEffect(() => {
    void refreshNotifications();
    if (!token) return;

    const interval = setInterval(() => {
      void refreshNotifications();
    }, 30_000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshNotifications();
      }
    });

    const onWindowFocus = () => {
      void refreshNotifications();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', onWindowFocus);
    }

    return () => {
      clearInterval(interval);
      appStateSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', onWindowFocus);
      }
      dismissToast();
    };
  }, [token, refreshNotifications, dismissToast]);

  const enableBrowserAlerts = useCallback(async (): Promise<BrowserAlertPermission> => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserAlertsPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = (await window.Notification.requestPermission()) as BrowserAlertPermission;
      setBrowserAlertsPermission(result);
      return result;
    } catch {
      const fallback = readBrowserPermission();
      setBrowserAlertsPermission(fallback);
      return fallback;
    }
  }, []);

  const markRead = useCallback(
    async (notificationId: string) => {
      if (!token) return;
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, readAt: n.readAt ?? nowIso } : n)),
      );
      try {
        await roomieApi.markNotificationRead(token, notificationId);
      } catch {
        void refreshNotifications();
      }
    },
    [token, refreshNotifications],
  );

  const markAllRead = useCallback(async () => {
    if (!token) return;
    const nowIso = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
    try {
      await roomieApi.markAllNotificationsRead(token);
    } catch {
      void refreshNotifications();
    }
  }, [token, refreshNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.readAt).length,
    [notifications],
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      liveToast,
      browserAlertsPermission,
      dismissToast,
      enableBrowserAlerts,
      refreshNotifications,
      markRead,
      markAllRead,
    }),
    [
      notifications,
      unreadCount,
      loading,
      liveToast,
      browserAlertsPermission,
      dismissToast,
      enableBrowserAlerts,
      refreshNotifications,
      markRead,
      markAllRead,
    ],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationsProvider');
  }
  return ctx;
}
