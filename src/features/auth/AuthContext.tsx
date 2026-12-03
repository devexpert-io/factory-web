import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, apiClient, type AuthResponse, type User } from '../../api';

export interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  suppressReturnTo: boolean;
  clearSuppressReturnTo: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (fullName: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(apiClient.getTokens()));
  const [suppressReturnTo, setSuppressReturnTo] = useState<boolean>(false);

  const clearSuppressReturnTo = useCallback(() => {
    setSuppressReturnTo(false);
  }, []);

  const applyAuthResponse = useCallback((auth: AuthResponse): User => {
    apiClient.setTokens({
      accessToken: auth.access_token,
      refreshToken: auth.refresh_token,
    });
    setSuppressReturnTo(false);
    setUser(auth.user);
    return auth.user;
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const tokens = apiClient.getTokens();
    if (!tokens?.accessToken) {
      setUser(null);
      return null;
    }
    try {
      const me = await api.getCurrentUser();
      setUser(me);
      return me;
    } catch {
      apiClient.clearTokens();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    apiClient.setSessionExpiredHandler(() => {
      setUser(null);
    });

    const tokens = apiClient.getTokens();
    if (!tokens?.accessToken) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const me = await api.getCurrentUser();
        if (!cancelled) {
          setUser(me);
        }
      } catch {
        if (!cancelled) {
          apiClient.clearTokens();
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      apiClient.setSessionExpiredHandler(undefined);
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const auth = await api.loginUser({ email: email.trim(), password });
      return applyAuthResponse(auth);
    },
    [applyAuthResponse],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<User> => {
      const auth = await api.registerUser({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      return applyAuthResponse(auth);
    },
    [applyAuthResponse],
  );

  const logout = useCallback(async (): Promise<void> => {
    const tokens = apiClient.getTokens();
    try {
      if (tokens?.refreshToken) {
        await api.logoutUser({ refresh_token: tokens.refreshToken });
      }
    } catch {
      // Clear local session even if server logout fails
    } finally {
      apiClient.clearTokens();
      setSuppressReturnTo(true);
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      suppressReturnTo,
      clearSuppressReturnTo,
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      isLoading,
      suppressReturnTo,
      clearSuppressReturnTo,
      login,
      register,
      logout,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
