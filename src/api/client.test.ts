import { describe, expect, it, vi } from 'vitest';
import { ApiClient } from './client';
import { ApiError } from './errors';
import { createMemoryTokenStorage } from './tokenStorage';
import { createApiEndpoints } from './endpoints';

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

describe('api/ApiClient', () => {
  it('injects Authorization Bearer token automatically from token storage', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        id: 'usr_student_ana',
        email: 'ana.test@example.com',
        full_name: 'Ana García López',
        role: 'student',
        avatar_initials: 'AG',
        created_at: '2027-01-10T09:00:00Z',
      }),
    );

    const storage = createMemoryTokenStorage({
      accessToken: 'jwt_initial',
      refreshToken: 'rt_initial_1234567890',
    });
    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: storage,
    });
    const endpoints = createApiEndpoints(client);

    const me = await endpoints.getCurrentUser();
    expect(me.email).toBe('ana.test@example.com');

    const [, init] = fetchMock.mock.calls[0]!;
    const headers = init?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer jwt_initial');
  });

  it('parses structured ErrorResponse JSON into ApiError with code, message, details and requestId', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'payment_declined',
            message: 'El pago ha sido rechazado por la pasarela simulada (tok_decline).',
            details: { order_id: 'ord_failed_01', gateway_code: 'card_declined' },
          },
        },
        402,
        { 'X-Request-Id': 'req_abc123' },
      ),
    );

    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: createMemoryTokenStorage(),
    });

    await expect(
      client.requestJson('/api/v1/orders/checkout', { method: 'POST', body: {} }),
    ).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(402);
      expect(apiErr.code).toBe('payment_declined');
      expect(apiErr.message).toContain('tok_decline');
      expect(apiErr.details).toEqual({
        order_id: 'ord_failed_01',
        gateway_code: 'card_declined',
      });
      expect(apiErr.requestId).toBe('req_abc123');
      return true;
    });
  });

  it('rotates tokens via /api/v1/auth/refresh on 401 and retries original request', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'unauthorized', message: 'Token expirado' } }, 401),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'jwt_refreshed',
          refresh_token: 'rt_refreshed_1234567890',
          token_type: 'Bearer',
          expires_in: 3600,
          user: {
            id: 'usr_student_ana',
            email: 'ana.test@example.com',
            full_name: 'Ana García López',
            role: 'student',
            avatar_initials: 'AG',
            created_at: '2027-01-10T09:00:00Z',
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ items: [], total: 0 }));

    const storage = createMemoryTokenStorage({
      accessToken: 'jwt_expired',
      refreshToken: 'rt_old_1234567890',
    });
    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: storage,
    });

    const result = await client.requestJson<{ items: unknown[]; total: number }>('/api/v1/orders');
    expect(result.total).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(storage.getTokens()).toEqual({
      accessToken: 'jwt_refreshed',
      refreshToken: 'rt_refreshed_1234567890',
    });

    const retryHeaders = fetchMock.mock.calls[2]![1]?.headers as Headers;
    expect(retryHeaders.get('Authorization')).toBe('Bearer jwt_refreshed');
  });

  it('deduplicates concurrent refresh calls when multiple requests receive 401 simultaneously', async () => {
    let refreshCount = 0;

    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = String(input);
      const headers = init?.headers as Headers | Record<string, string> | undefined;
      const authHeader =
        headers instanceof Headers ? headers.get('Authorization') : headers?.Authorization;

      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCount += 1;
        return jsonResponse({
          access_token: 'jwt_fresh',
          refresh_token: 'rt_fresh_1234567890',
          token_type: 'Bearer',
          expires_in: 3600,
          user: {
            id: 'usr_student_ana',
            email: 'ana.test@example.com',
            full_name: 'Ana García López',
            role: 'student',
            avatar_initials: 'AG',
            created_at: '2027-01-10T09:00:00Z',
          },
        });
      }

      if (authHeader === 'Bearer jwt_expired') {
        return jsonResponse({ error: { code: 'unauthorized', message: 'Expired' } }, 401);
      }

      return jsonResponse({ ok: true });
    });

    const storage = createMemoryTokenStorage({
      accessToken: 'jwt_expired',
      refreshToken: 'rt_shared_1234567890',
    });
    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: storage,
    });

    const [a, b] = await Promise.all([
      client.requestJson('/api/v1/orders'),
      client.requestJson('/api/v1/tickets'),
    ]);
    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(refreshCount).toBe(1);
  });

  it('clears tokens and calls onSessionExpired when refresh fails', async () => {
    const onSessionExpired = vi.fn();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'unauthorized', message: 'Expired' } }, 401),
      )
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'unauthorized', message: 'Revoked refresh' } }, 401),
      );

    const storage = createMemoryTokenStorage({
      accessToken: 'jwt_expired',
      refreshToken: 'rt_revoked_1234567890',
    });
    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: storage,
      onSessionExpired,
    });

    await expect(client.requestJson('/api/v1/orders')).rejects.toBeInstanceOf(ApiError);
    expect(storage.getTokens()).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('does not trigger refresh retry when login itself returns 401', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({ error: { code: 'unauthorized', message: 'Credenciales inválidas' } }, 401),
    );

    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: createMemoryTokenStorage({
        accessToken: 'jwt_any',
        refreshToken: 'rt_any_1234567890',
      }),
    });
    const endpoints = createApiEndpoints(client);

    await expect(
      endpoints.loginUser({ email: 'bad@example.com', password: 'wrong' }),
    ).rejects.toMatchObject({ status: 401, code: 'unauthorized' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('handles 204 No Content and parses Content-Disposition filenames on text downloads', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response('FACTURA FC-2027-000001\nTOTAL: 499,00 EUR', {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Disposition': 'inline; filename="factura-FC-2027-000001.txt"',
          },
        }),
      );

    const client = new ApiClient({
      baseUrl: 'http://localhost:8080',
      fetchImpl: fetchMock,
      tokenStorage: createMemoryTokenStorage(),
    });
    const endpoints = createApiEndpoints(client);

    await expect(endpoints.deleteCourse('crs_tmp')).resolves.toBeUndefined();
    const invoice = await endpoints.getOrderInvoice('ord_001');
    expect(invoice.filename).toBe('factura-FC-2027-000001.txt');
    expect(invoice.content).toContain('499,00 EUR');
  });
});
