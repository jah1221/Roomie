import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { roomieApi, type ApiUser } from '@/services/api-client';
import { clearRefreshToken, loadRefreshToken, saveRefreshToken } from './token-storage';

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
  verifyOtp: (code: string) => Promise<ApiUser>;
  updateProfile: (payload: {
    displayName: string;
    avatarId?: string | null;
    avatarBg?: string | null;
    photoUrl?: string | null;
  }) => Promise<ApiUser>;
  editEmail: () => void;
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

  // Auto-restore remembered session on app launch
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const storedRefresh = await loadRefreshToken();
        if (!storedRefresh) {
          if (active) setState((prev) => ({ ...prev, hydrating: false }));
          return;
        }
        const refreshed = await roomieApi.refreshSession(storedRefresh);
        await saveRefreshToken(refreshed.refreshToken);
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
      } catch {
        await clearRefreshToken();
        if (active) setState((prev) => ({ ...prev, hydrating: false }));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Proactively refresh access token before the 15-minute TTL expires
  useEffect(() => {
    if (!state.accessToken || !state.refreshToken) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const refreshed = await roomieApi.refreshSession(state.refreshToken!);
          if (state.rememberMe) {
            await saveRefreshToken(refreshed.refreshToken);
          }
          if (!cancelled) {
            setState((prev) => ({
              ...prev,
              accessToken: refreshed.accessToken,
              refreshToken: refreshed.refreshToken,
              user: refreshed.user,
            }));
          }
        } catch {
          // Keep current state until explicit sign-out or next retry
        }
      })();
    }, 12 * 60 * 1000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state.accessToken, state.refreshToken, state.rememberMe]);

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

  const verifyOtp = async (code: string): Promise<ApiUser> => {
    if (!state.pendingEmail) {
      throw new Error('Please enter your email first.');
    }
    const res = await roomieApi.verifyOtp(state.pendingEmail, code);
    if (state.rememberMe) {
      await saveRefreshToken(res.refreshToken);
    } else {
      await clearRefreshToken();
    }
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
        verifyOtp,
        updateProfile,
        editEmail,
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
