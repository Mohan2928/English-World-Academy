/**
 * Standardized API client utilizing native fetch().
 * Preserves Django session cookies (credentials: "include") and CSRF tokens.
 */

/**
 * Resolves a request URL against the optional VITE_API_BASE_URL.
 * Supports:
 * 1. Absolute URLs (http:// or https://) -> returned unchanged.
 * 2. Relative URLs (/api/...) on the same domain (VITE_API_BASE_URL empty) -> returned unchanged.
 * 3. Relative URLs (/api/...) on separate domains (VITE_API_BASE_URL configured) -> prepended with base URL.
 */
export function resolveApiUrl(path: string): string {
  if (!path || path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return path;
  }
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
}

export function getCookie(name: string): string {
  const prefix = `${name}=`;
  const item = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : "";
}

export async function getCsrfToken(): Promise<string> {
  const existing = getCookie("csrftoken");
  if (existing) {
    return existing;
  }
  try {
    const res = await fetch(resolveApiUrl("/api/csrf/"), { credentials: "include" });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.csrfToken) return data.csrfToken;
    }
  } catch {
    // Fallback to cookie
  }
  return getCookie("csrftoken");
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type");
  const isJson = contentType && contentType.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : null;

  if (!res.ok) {
    let errorMsg = "A network error occurred. Please try again.";
    if (data && typeof data === "object") {
      if (typeof (data as { detail?: string }).detail === "string") {
        errorMsg = (data as { detail: string }).detail;
      } else {
        const first = Object.values(data).flat().find(Boolean);
        if (typeof first === "string") errorMsg = first;
      }
    } else if (res.status === 401) {
      errorMsg = "Authentication required. Please sign in.";
    } else if (res.status === 403) {
      errorMsg = "Access denied. You do not have permission to perform this action.";
    } else if (res.status === 404) {
      errorMsg = "The requested resource was not found.";
    }
    throw new ApiError(errorMsg, res.status, data);
  }

  return data as T;
}

export async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(resolveApiUrl(url), {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  });
  return handleResponse<T>(res);
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  const csrf = await getCsrfToken();
  const isFormData = body instanceof FormData;

  const headers: Record<string, string> = {
    "X-CSRFToken": csrf,
    Accept: "application/json",
  };
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(resolveApiUrl(url), {
    method: "POST",
    credentials: "include",
    headers,
    body: isFormData ? (body as FormData) : JSON.stringify(body ?? {}),
  });
  return handleResponse<T>(res);
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  const csrf = await getCsrfToken();
  const isFormData = body instanceof FormData;

  const headers: Record<string, string> = {
    "X-CSRFToken": csrf,
    Accept: "application/json",
  };
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(resolveApiUrl(url), {
    method: "PATCH",
    credentials: "include",
    headers,
    body: isFormData ? (body as FormData) : JSON.stringify(body ?? {}),
  });
  return handleResponse<T>(res);
}

export async function apiDelete<T = { detail: string }>(url: string): Promise<T> {
  const csrf = await getCsrfToken();
  const res = await fetch(resolveApiUrl(url), {
    method: "DELETE",
    credentials: "include",
    headers: {
      "X-CSRFToken": csrf,
      Accept: "application/json",
    },
  });
  return handleResponse<T>(res);
}
