// Session credentials stay strictly in JS memory — never persisted in localStorage or sessionStorage.
let memoryToken: string | null = null;
let memoryCsrfToken: string | null = null;

export function setSessionCredentials(token: string, csrfToken: string) {
  memoryToken = token;
  memoryCsrfToken = csrfToken;
}

export function clearSessionCredentials() {
  memoryToken = null;
  memoryCsrfToken = null;
}

export function hasSessionToken(): boolean {
  return Boolean(memoryToken);
}

export function getCsrfTokenPreview(): string {
  if (!memoryCsrfToken) return 'Not issued';
  return `${memoryCsrfToken.slice(0, 8)}…${memoryCsrfToken.slice(-4)}`;
}

export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;

  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (
    memoryCsrfToken &&
    method !== 'GET' &&
    method !== 'HEAD' &&
    method !== 'OPTIONS'
  ) {
    headers.set('X-CSRF-Token', memoryCsrfToken);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = {};
    }
  }

  if (!response.ok) {
    const errMsg =
      typeof json.error === 'string'
        ? json.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(errMsg, response.status, json);
  }

  return json as T;
}
