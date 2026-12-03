export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

const STORAGE_KEY = 'factory_campus_auth_tokens';

export interface TokenStorage {
  getTokens(): AuthTokens | null;
  setTokens(tokens: AuthTokens): void;
  clearTokens(): void;
}

function getSafeBrowserLocalStorage(): Storage | null {
  try {
    if (
      typeof window !== 'undefined' &&
      window.localStorage &&
      typeof window.localStorage.getItem === 'function' &&
      typeof window.localStorage.setItem === 'function' &&
      typeof window.localStorage.removeItem === 'function'
    ) {
      return window.localStorage;
    }
  } catch {
    // Storage unavailable (private mode or restricted sandbox)
  }
  return null;
}

export function createBrowserTokenStorage(storageKey = STORAGE_KEY): TokenStorage {
  let memoryFallback: AuthTokens | null = null;

  return {
    getTokens(): AuthTokens | null {
      const storage = getSafeBrowserLocalStorage();
      if (!storage) {
        return memoryFallback;
      }
      try {
        const raw = storage.getItem(storageKey);
        if (!raw) {
          return memoryFallback;
        }
        const parsed: unknown = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          typeof (parsed as AuthTokens).accessToken === 'string' &&
          typeof (parsed as AuthTokens).refreshToken === 'string'
        ) {
          return {
            accessToken: (parsed as AuthTokens).accessToken,
            refreshToken: (parsed as AuthTokens).refreshToken,
          };
        }
        return null;
      } catch {
        return memoryFallback;
      }
    },

    setTokens(tokens: AuthTokens): void {
      memoryFallback = { ...tokens };
      const storage = getSafeBrowserLocalStorage();
      if (!storage) {
        return;
      }
      try {
        storage.setItem(storageKey, JSON.stringify(tokens));
      } catch {
        // Keep in-memory fallback if storage quota or security policy rejects write
      }
    },

    clearTokens(): void {
      memoryFallback = null;
      const storage = getSafeBrowserLocalStorage();
      if (!storage) {
        return;
      }
      try {
        storage.removeItem(storageKey);
      } catch {
        // Ignore storage restriction errors
      }
    },
  };
}

export function createMemoryTokenStorage(initial: AuthTokens | null = null): TokenStorage {
  let current = initial;
  return {
    getTokens: () => current,
    setTokens: (tokens: AuthTokens) => {
      current = { ...tokens };
    },
    clearTokens: () => {
      current = null;
    },
  };
}
