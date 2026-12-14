import type { ErroCampo } from '../types/api';
import { fetchComSolicitacoes } from '../mocks/solicitacoesMock';

export type Query = Record<string, string | number | boolean | null | undefined>;
export interface RequestOptions { signal?: AbortSignal; anonymous?: boolean }

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
    public readonly errosCampos: ErroCampo[] = [],
  ) { super(mensagem); this.name = 'ApiError'; }
}

export function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError(0, 'ERRO_DE_REDE', 'Não foi possível conectar à API. Confira sua conexão e tente novamente.');
}

export function fieldErrors(error: unknown): Record<string, string> {
  return Object.fromEntries(asApiError(error).errosCampos.map(({ campo, mensagem }) => [campo, mensagem]));
}

let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;
export function setAccessToken(token: string | null) { accessToken = token; }
export function setUnauthorizedHandler(handler: (() => void) | null) { onUnauthorized = handler; }

export function createApiClient(config: {
  baseUrl: string;
  fetcher?: typeof fetch;
  getToken?: () => string | null;
  unauthorized?: () => void;
  timeoutMs?: number;
}) {
  const base = config.baseUrl.replace(/\/+$/, '');
  const fetcher = config.fetcher ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const getToken = config.getToken ?? (() => accessToken);

  async function request<T>(method: string, path: string, body?: unknown, query?: Query,
    options: RequestOptions = {}): Promise<T> {
    if (!/^https?:\/\//.test(base) || !path.startsWith('/') || path.startsWith('//')) {
      throw new ApiError(0, 'CONFIGURACAO_INVALIDA', 'Confira a URL pública da API na configuração do aplicativo.');
    }
    const params = Object.entries(query ?? {}).filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`).join('&');
    const url = `${base}${path}${params ? `?${params}` : ''}`;
    const token = options.anonymous ? null : getToken();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    if (options.signal?.aborted) controller.abort();
    options.signal?.addEventListener('abort', cancel, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, config.timeoutMs ?? 30000);
    try {
      const response = await fetcher(url, {
        method, signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (response.status === 204) return undefined as T;
      const text = await response.text();
      let data: unknown;
      try { data = text ? JSON.parse(text) : undefined; } catch { data = undefined; }
      if (!response.ok) {
        if (response.status === 401 && token && token === getToken()) {
          (config.unauthorized ?? (() => onUnauthorized?.()))();
        }
        const failure = data && typeof data === 'object' ? data as Record<string, unknown> : {};
        const fields = Array.isArray(failure.errosCampos) ? failure.errosCampos.filter(
          (item): item is ErroCampo => !!item && typeof item === 'object'
            && typeof item.campo === 'string' && typeof item.mensagem === 'string') : [];
        const messages: Record<number, string> = {
          400: 'Revise os campos informados.', 401: 'Sua sessão expirou. Entre novamente.',
          403: 'Seu perfil não permite esta operação.', 404: 'Registro não encontrado.',
          409: 'Os dados não puderam ser salvos. Revise a mensagem e consulte o registro atual.',
        };
        throw new ApiError(response.status,
          typeof failure.codigo === 'string' ? failure.codigo : `HTTP_${response.status}`,
          typeof failure.mensagem === 'string' ? failure.mensagem : messages[response.status] ?? 'A API não conseguiu atender à solicitação.', fields);
      }
      if (data === undefined) throw new ApiError(response.status, 'RESPOSTA_INVALIDA', 'A API retornou uma resposta inesperada.');
      return data as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (options.signal?.aborted) throw error;
      if (timedOut) throw new ApiError(0, 'TEMPO_ESGOTADO', 'A conexão demorou demais. Consulte o registro antes de reenviar uma alteração.');
      throw asApiError(error);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', cancel);
    }
  }

  return {
    get: <T>(path: string, query?: Query, options?: RequestOptions) => request<T>('GET', path, undefined, query, options),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, undefined, options),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body, undefined, options),
    patch: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PATCH', path, body, undefined, options),
    delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, undefined, options),
  };
}

const usarMock =
  typeof __DEV__ !== 'undefined' &&
  __DEV__ &&
  process.env.EXPO_PUBLIC_USE_MOCKS === 'true';

export const api = createApiClient({
  baseUrl: usarMock
    ? 'http://localhost:8080/api/v1'
    : process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1',
  fetcher: usarMock ? fetchComSolicitacoes : undefined,
});