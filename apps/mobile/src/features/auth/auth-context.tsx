import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Platform } from 'react-native';
import { roomieApi, RoomieApiError, type ApiUser, type AuthSessionResponse } from '@/services/api-client';
import {
  clearRefreshToken,
  clearTrustedDeviceToken,
  getOrCreateDeviceId,
  loadRefreshToken,
  loadTrustedDeviceToken,
  saveRefreshToken,
  saveTrustedDeviceToken,
} from './token-storage';

let initialRestorePromise: Promise<AuthSessionResponse | null> | null = null;

export interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: ApiUser | null;
  pendingEmail: string;
  rememberMe: boolean;
  hydrating: boolean;
  resendAt: number;
  expiresAt: number;
}

interface AuthContextValue {
  state: AuthState;
  isAuthenticated: boolean;
  setRememberMe: (value: boolean) => void;
  requestOtp: (email: string, rememberMe?: boolean) => Promise<void>;
  tryTrustedLogin: (email: string, rememberMe?: boolean) => Promise<ApiUser | null>;
  verifyOtp: (code: string) => Promise<ApiUser>;
  updateProfile: (payload: {
    displayName: string;
    avatarId?: string | null;
    avatarBg?: string | null;
    photoUrl?: string | null;
  }) => Promise<ApiUser>;
  requestEmailChange: (newEmail: string) => Promise<{ expiresInSeconds: number }>;
  confirmEmailChange: (newEmail: string, code: string) => Promise<ApiUser>;
  editEmail: () => void;
  refreshAccessToken: () => Promise<string | null>;
  logout: () => Promise<void>;
}

const initialState: AuthState = {
  accessToken: null,
  refreshToken: null,
  user: null,
  pendingEmail: '',
  rememberMe: true,
  hydrating: true,
  resendAt: 0,
  expiresAt: 0,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>(initialState);
  const refreshInFlightRef = useRef<Promise<string | null> | null>(null);
  const lastRefreshedAtRef = useRef<number>(0);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }
    const tokenToUse = state.refreshToken ?? (await loadRefreshToken());
    if (!tokenToUse) return null;

    const promise = (async () => {
      try {
        const refreshed = await roomieApi.refreshSession(tokenToUse);
        if (state.rememberMe) {
          await saveRefreshToken(refreshed.refreshToken);
        }
        lastRefreshedAtRef.current = Date.now();
        setState((prev) => ({
          ...prev,
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
          user: refreshed.user,
        }));
        return refreshed.accessToken;
      } catch {
        return null;
      } finally {
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = promise;
    return promise;
  }, [state.refreshToken, state.rememberMe]);

  // Auto-restore remembered session on app launch (deduplicated against StrictMode double-mount)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!initialRestorePromise) {
          initialRestorePromise = (async () => {
            const storedRefresh = await loadRefreshToken();
            if (!storedRefresh) return null;
            const refreshed = await roomieApi.refreshSession(storedRefresh);
            await saveRefreshToken(refreshed.refreshToken);
            return refreshed;
          })();
        }
        const refreshed = await initialRestorePromise;
        if (!refreshed) {
          if (active) setState((prev) => ({ ...prev, hydrating: false }));
          return;
        }
        lastRefreshedAtRef.current = Date.now();
        if (active) {
          setState((prev) => ({
            ...prev,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
            user: refreshed.user,
            rememberMe: true,
            hydrating: false,
          }));
        }
      } catch (err) {
        if (err instanceof RoomieApiError && err.status === 401) {
          await clearRefreshToken();
        }
        if (active) setState((prev) => ({ ...prev, hydrating: false }));
      } finally {
        // Clear module cache after settling so future sign-outs/re-mounts start fresh
        setTimeout(() => {
          initialRestorePromise = null;
        }, 1000);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Keep refresh token in sync across browser tabs
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'roomie_refresh_token') return;
      if (event.newValue) {
        setState((prev) => ({ ...prev, refreshToken: event.newValue }));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Proactively refresh access token before the 15-minute TTL expires (and on tab/app resume)
  useEffect(() => {
    if (!state.accessToken || !state.refreshToken) return;
    const timer = setTimeout(() => {
      void refreshAccessToken();
    }, 12 * 60 * 1000);

    const refreshIfStale = () => {
      if (Date.now() - lastRefreshedAtRef.current >= 10 * 60 * 1000) {
        void refreshAccessToken();
      }
    };

    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshIfStale();
    });
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', refreshIfStale);
    }

    return () => {
      clearTimeout(timer);
      appSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', refreshIfStale);
      }
    };
  }, [state.accessToken, state.refreshToken, refreshAccessToken]);

  const setRememberMe = (value: boolean) => {
    setState((prev) => ({ ...prev, rememberMe: value }));
  };

  const requestOtp = async (email: string, rememberMe?: boolean) => {
    const normalized = email.trim().toLowerCase();
    const res = await roomieApi.requestOtp(normalized);
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      pendingEmail: normalized,
      rememberMe: rememberMe ?? prev.rememberMe,
      resendAt: now + 30_000,
      expiresAt: now + res.expiresInSeconds * 1000,
    }));
  };

  const tryTrustedLogin = async (email: string, rememberMe?: boolean): Promise<ApiUser | null> => {
    const normalized = email.trim().toLowerCase();
    const shouldRemember = rememberMe ?? state.rememberMe;
    const [deviceId, trustedToken] = await Promise.all([
      getOrCreateDeviceId(),
      loadTrustedDeviceToken(normalized),
    ]);
    if (!trustedToken) return null;

    try {
      const res = await roomieApi.trustedLogin({
        email: normalized,
        deviceId,
        trustedDeviceToken: trustedToken,
      });
      if (shouldRemember) {
        await saveRefreshToken(res.refreshToken);
      } else {
        await clearRefreshToken();
      }
      lastRefreshedAtRef.current = Date.now();
      setState((prev) => ({
        ...prev,
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        user: res.user,
        pendingEmail: '',
        rememberMe: shouldRemember,
      }));
      return res.user;
    } catch (err) {
      if (err instanceof RoomieApiError && err.status === 401) {
        await clearTrustedDeviceToken(normalized);
      }
      return null;
    }
  };

  const verifyOtp = async (code: string): Promise<ApiUser> => {
    if (!state.pendingEmail) {
      throw new Error('Please enter your email first.');
    }
    const deviceId = state.rememberMe ? await getOrCreateDeviceId() : undefined;
    const res = await roomieApi.verifyOtp(state.pendingEmail, code, {
      rememberDevice: state.rememberMe,
      deviceId,
    });
    if (state.rememberMe) {
      await saveRefreshToken(res.refreshToken);
      if (res.trustedDeviceToken) {
        await saveTrustedDeviceToken(state.pendingEmail, res.trustedDeviceToken);
      }
    } else {
      await clearRefreshToken();
    }
    lastRefreshedAtRef.current = Date.now();
    setState((prev) => ({
      ...prev,
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      user: res.user,
    }));
    return res.user;
  };

  const updateProfile: AuthContextValue['updateProfile'] = async (payload) => {
    if (!state.accessToken) {
      throw new Error('You must be signed in to update your profile.');
    }
    const res = await roomieApi.updateMe(state.accessToken, payload);
    setState((prev) => ({ ...prev, user: res.user }));
    return res.user;
  };

  const requestEmailChange: AuthContextValue['requestEmailChange'] = async (newEmail) => {
    if (!state.accessToken) {
      throw new Error('You must be signed in to change your email.');
    }
    return roomieApi.requestEmailChangeOtp(state.accessToken, newEmail.trim().toLowerCase());
  };

  const confirmEmailChange: AuthContextValue['confirmEmailChange'] = async (newEmail, code) => {
    if (!state.accessToken) {
      throw new Error('You must be signed in to change your email.');
    }
    const normalized = newEmail.trim().toLowerCase();
    const res = await roomieApi.confirmEmailChange(state.accessToken, normalized, code.trim());
    setState((prev) => ({ ...prev, user: res.user }));
    return res.user;
  };

  const editEmail = () => {
    setState((prev) => ({ ...prev, pendingEmail: '', resendAt: 0, expiresAt: 0 }));
  };

  const logout = async () => {
    if (state.refreshToken) {
      await roomieApi.logout(state.refreshToken).catch(() => undefined);
    }
    await clearRefreshToken();
    setState({ ...initialState, hydrating: false });
  };

  return (
    <AuthContext.Provider
      value={{
        state,
        isAuthenticated: Boolean(state.accessToken && state.user),
        setRememberMe,
        requestOtp,
        tryTrustedLogin,
        verifyOtp,
        updateProfile,
        requestEmailChange,
        confirmEmailChange,
        editEmail,
        refreshAccessToken,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('AuthProvider is missing');
  return ctx;
}
