const BASE = '/backend';

const ACCESS_KEY = 'dj_admin_access';
const REFRESH_KEY = 'dj_admin_refresh';

interface Envelope<T> {
  isSuccess: boolean;
  code: string;
  message: string;
  data: T;
  errorCode?: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errorCode?: string,
  ) {
    super(message);
  }
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function doFetch(path: string, init: RequestInit, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(BASE + path, { ...init, headers });
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(BASE + '/auth/reissue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as Envelope<{ accessToken: string; refreshToken: string }>;
    if (!body.isSuccess) return false;
    setTokens(body.data.accessToken, body.data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

/** 백엔드 API 호출. 401이면 리프레시 토큰으로 1회 재시도하고, 실패 시 토큰을 지우고 ApiError(401)를 던진다. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await doFetch(path, init, getAccessToken());

  if (res.status === 401 && getRefreshToken()) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      res = await doFetch(path, init, getAccessToken());
    } else {
      clearTokens();
    }
  }

  const body = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!body) {
    throw new ApiError(res.status, '서버 응답을 해석할 수 없습니다.');
  }
  if (!res.ok || !body.isSuccess) {
    throw new ApiError(res.status, body.message || '요청에 실패했습니다.', body.errorCode);
  }
  return body.data;
}
