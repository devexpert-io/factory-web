import { ApiError, buildApiErrorFromResponse } from './errors';
import {
  type AuthTokens,
  type TokenStorage,
  createBrowserTokenStorage,
} from './tokenStorage';
import type { AuthResponse } from './types';

export interface ApiClientConfig {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  tokenStorage?: TokenStorage;
  onSessionExpired?: () => void;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  skipAuth?: boolean;
  skipAuthRetry?: boolean;
  accept?: string;
  signal?: AbortSignal;
}

export interface TextDownloadResult {
  content: string;
  contentType: string;
  filename: string | null;
}

const DEFAULT_API_BASE_URL = 'http://localhost:8080';

function resolveDefaultBaseUrl(): string {
  const configured = import.meta.env?.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE_URL;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${normalizedBase}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function parseContentDispositionFilename(headerValue: string | null): string | null {
  if (!headerValue) {
    return null;
  }
  const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(headerValue);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const simpleMatch = /filename="?([^";\n]+)"?/i.exec(headerValue);
  return simpleMatch?.[1]?.trim() ?? null;
}

const NON_REFRESHABLE_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
]);

export class ApiClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly tokenStorage: TokenStorage;
  private onSessionExpired?: () => void;
  private activeRefreshPromise: Promise<AuthTokens | null> | null = null;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? resolveDefaultBaseUrl()).replace(/\/+$/, '');
    this.fetchImpl = config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    this.tokenStorage = config.tokenStorage ?? createBrowserTokenStorage();
    this.onSessionExpired = config.onSessionExpired;
  }

  setSessionExpiredHandler(handler: (() => void) | undefined): void {
    this.onSessionExpired = handler;
  }

  getTokens(): AuthTokens | null {
    return this.tokenStorage.getTokens();
  }

  setTokens(tokens: AuthTokens): void {
    this.tokenStorage.setTokens(tokens);
  }

  clearTokens(): void {
    this.tokenStorage.clearTokens();
  }

  async requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.executeRequest(path, options);
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  async requestVoid(path: string, options: RequestOptions = {}): Promise<void> {
    await this.executeRequest(path, options);
  }

  async requestText(path: string, options: RequestOptions = {}): Promise<TextDownloadResult> {
    const response = await this.executeRequest(path, options);
    const content = await response.text();
    const contentType = response.headers.get('Content-Type') ?? 'text/plain; charset=utf-8';
    const filename = parseContentDispositionFilename(response.headers.get('Content-Disposition'));
    return { content, contentType, filename };
  }

  private async executeRequest(path: string, options: RequestOptions): Promise<Response> {
    const url = buildUrl(this.baseUrl, path, options.query);
    const response = await this.performFetch(url, options);

    if (
      response.status === 401 &&
      !options.skipAuth &&
      !options.skipAuthRetry &&
      !NON_REFRESHABLE_PATHS.has(path)
    ) {
      const refreshed = await this.refreshTokens();
      if (refreshed) {
        const retryResponse = await this.performFetch(url, {
          ...options,
          skipAuthRetry: true,
        });
        if (!retryResponse.ok) {
          throw await buildApiErrorFromResponse(retryResponse);
        }
        return retryResponse;
      }
    }

    if (!response.ok) {
      throw await buildApiErrorFromResponse(response);
    }

    return response;
  }

  private async performFetch(url: string, options: RequestOptions): Promise<Response> {
    const headers = new Headers();
    if (options.accept) {
      headers.set('Accept', options.accept);
    } else {
      headers.set('Accept', 'application/json');
    }

    if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }

    if (!options.skipAuth) {
      const tokens = this.tokenStorage.getTokens();
      if (tokens?.accessToken) {
        headers.set('Authorization', `Bearer ${tokens.accessToken}`);
      }
    }

    try {
      return await this.fetchImpl(url, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: options.signal,
      });
    } catch (networkError) {
      throw new ApiError({
        status: 0,
        code: 'network_error',
        message:
          'No se puede conectar con la API de Factory Campus. Comprueba que factory-api esté arrancado en ' +
          this.baseUrl +
          '.',
        details: {
          cause: networkError instanceof Error ? networkError.message : String(networkError),
        },
      });
    }
  }

  private async refreshTokens(): Promise<AuthTokens | null> {
    if (this.activeRefreshPromise) {
      return this.activeRefreshPromise;
    }

    const currentTokens = this.tokenStorage.getTokens();
    if (!currentTokens?.refreshToken) {
      return null;
    }

    this.activeRefreshPromise = (async () => {
      try {
        const url = buildUrl(this.baseUrl, '/api/v1/auth/refresh');
        const response = await this.fetchImpl(url, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh_token: currentTokens.refreshToken }),
        });

        if (!response.ok) {
          this.clearTokens();
          this.onSessionExpired?.();
          return null;
        }

        const authData = (await response.json()) as AuthResponse;
        const nextTokens: AuthTokens = {
          accessToken: authData.access_token,
          refreshToken: authData.refresh_token,
        };
        this.setTokens(nextTokens);
        return nextTokens;
      } catch {
        this.clearTokens();
        this.onSessionExpired?.();
        return null;
      } finally {
        this.activeRefreshPromise = null;
      }
    })();

    return this.activeRefreshPromise;
  }
}

export const apiClient = new ApiClient();
