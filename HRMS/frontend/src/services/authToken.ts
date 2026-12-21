const JWT_STORAGE_KEY = 'prompt_hrms_jwt_v1';

let interceptorInstalled = false;

export function getStoredJwtToken(): string {
  try {
    return sessionStorage.getItem(JWT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredJwtToken(token?: string | null): void {
  try {
    if (token && token.trim()) {
      sessionStorage.setItem(JWT_STORAGE_KEY, token.trim());
    } else {
      sessionStorage.removeItem(JWT_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

export function clearStoredJwtToken(): void {
  try {
    sessionStorage.removeItem(JWT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getJwtAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredJwtToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra || {}),
  };
}

/**
 * Installs a lightweight same-origin `/api/v1/` fetch interceptor once so every
 * API call automatically carries `Authorization: Bearer <JWT>`.
 */
export function installJwtFetchInterceptor(): void {
  if (interceptorInstalled || typeof window === 'undefined' || !window.fetch) return;
  interceptorInstalled = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (urlStr.startsWith('/api/v1/') || urlStr.includes('/api/v1/')) {
      const token = getStoredJwtToken();
      if (token) {
        const headers = new Headers(
          init?.headers ?? (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined)
        );
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return originalFetch(input, { ...init, headers });
      }
    }
    return originalFetch(input, init);
  };
}
