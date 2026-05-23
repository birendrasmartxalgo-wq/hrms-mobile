import * as SecureStore from 'expo-secure-store';

const RAW_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';
const API_BASE = `${RAW_API_URL.replace(/\/$/, '')}/api/v1`;

const TOKEN_KEY = 'hrms_token';
const REFRESH_KEY = 'hrms_refresh';

export type ApiError = {
  value: { message?: string; [k: string]: any };
  status: number;
};

export type ApiResult<T> = { data: T | null; error: ApiError | null };

type QueryValue = string | number | boolean | undefined | null;
type RequestOpts = {
  query?: Record<string, QueryValue> | undefined;
  headers?: Record<string, string>;
  /** Skip Authorization header (e.g. login/refresh). */
  skipAuth?: boolean;
};

function buildUrl(path: string, query?: RequestOpts['query']): string {
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return qs ? `${url}?${qs}` : url;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  opts: RequestOpts = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(opts.headers ?? {}),
  };

  let payload: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      payload = body;
    } else {
      headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
      payload = JSON.stringify(body);
    }
  }

  if (!opts.skipAuth) {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch (e) {
      console.warn('Failed to retrieve token', e);
    }
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body: payload,
    });
  } catch (e: any) {
    return {
      data: null,
      error: { value: { message: e?.message ?? 'Network error' }, status: 0 },
    };
  }

  const text = await res.text();
  let parsed: any = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const value =
      parsed && typeof parsed === 'object'
        ? parsed
        : { message: typeof parsed === 'string' ? parsed : res.statusText };
    return { data: null, error: { value, status: res.status } };
  }

  return { data: parsed as T, error: null };
}

export const api = {
  get: <T = any>(path: string, opts?: RequestOpts) => request<T>('GET', path, undefined, opts),
  post: <T = any>(path: string, body?: unknown, opts?: RequestOpts) =>
    request<T>('POST', path, body, opts),
  put: <T = any>(path: string, body?: unknown, opts?: RequestOpts) =>
    request<T>('PUT', path, body, opts),
  patch: <T = any>(path: string, body?: unknown, opts?: RequestOpts) =>
    request<T>('PATCH', path, body, opts),
  delete: <T = any>(path: string, opts?: RequestOpts) =>
    request<T>('DELETE', path, undefined, opts),
};

export const API_URL = RAW_API_URL;

/**
 * Attempt a one-shot refresh using the stored refresh token.
 * Returns the new access token on success, or null on failure.
 * Callers should clear SecureStore + auth state when this returns null.
 */
export async function tryRefreshToken(): Promise<string | null> {
  try {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
    if (!refreshToken) return null;

    const { data, error } = await api.post<{ token?: string }>(
      '/auth/refresh',
      { refreshToken },
      { skipAuth: true },
    );
    if (error || !data?.token) return null;

    await SecureStore.setItemAsync(TOKEN_KEY, data.token);
    return data.token;
  } catch {
    return null;
  }
}
