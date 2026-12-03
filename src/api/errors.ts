import type { ErrorResponse } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown> | null;
  readonly requestId: string | null;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown> | null;
    requestId?: string | null;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details ?? null;
    this.requestId = params.requestId ?? null;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function isErrorResponsePayload(payload: unknown): payload is ErrorResponse {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const maybeError = (payload as { error?: unknown }).error;
  if (!maybeError || typeof maybeError !== 'object') {
    return false;
  }
  const errObj = maybeError as Record<string, unknown>;
  return typeof errObj.code === 'string' && typeof errObj.message === 'string';
}

export async function buildApiErrorFromResponse(response: Response): Promise<ApiError> {
  const requestId = response.headers.get('X-Request-Id');
  const contentType = response.headers.get('Content-Type') ?? '';

  if (contentType.includes('application/json')) {
    try {
      const payload: unknown = await response.json();
      if (isErrorResponsePayload(payload)) {
        return new ApiError({
          status: response.status,
          code: payload.error.code,
          message: payload.error.message,
          details: payload.error.details ?? null,
          requestId,
        });
      }
    } catch {
      // Fall through to generic status error below
    }
  }

  let fallbackText = '';
  try {
    fallbackText = (await response.text()).trim();
  } catch {
    fallbackText = '';
  }

  return new ApiError({
    status: response.status,
    code: statusToFallbackCode(response.status),
    message: fallbackText || statusToSpanishFallbackMessage(response.status),
    details: null,
    requestId,
  });
}

function statusToFallbackCode(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 402:
      return 'payment_required';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    default:
      return status >= 500 ? 'internal_error' : 'http_error';
  }
}

function statusToSpanishFallbackMessage(status: number): string {
  switch (status) {
    case 400:
      return 'La solicitud contiene datos no válidos.';
    case 401:
      return 'Tu sesión ha expirado o las credenciales no son válidas.';
    case 402:
      return 'El pago ha sido rechazado por la pasarela simulada.';
    case 403:
      return 'No tienes permisos para realizar esta acción.';
    case 404:
      return 'No se ha encontrado el recurso solicitado.';
    case 409:
      return 'La operación entra en conflicto con el estado actual.';
    default:
      return 'Ha ocurrido un error inesperado al comunicar con Factory Campus API.';
  }
}

export function getReadableErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Ha ocurrido un error inesperado. Inténtalo de nuevo.';
}
