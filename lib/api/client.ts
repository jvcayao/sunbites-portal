import { useAuthStore } from "@/lib/store/auth";

import type { ApiError } from "@/types/auth";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL!;

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  /**
   * A login attempt has no active session to expire, so the global 401-means-
   * session-expired handling below doesn't apply to it (F-58). Every other
   * 401 in the app genuinely does mean an expired session.
   */
  skipAuthRedirect?: boolean;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { params, ...init } = options;
  const store = useAuthStore.getState();

  const url = new URL(`${BASE_URL}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined) url.searchParams.set(k, String(v));
    });
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(init.headers as Record<string, string>),
  };

  if (store.token) {
    headers["Authorization"] = `Bearer ${store.token}`;
  }

  const response = await fetch(url.toString(), { ...init, headers });

  if (response.status === 401 && !options.skipAuthRedirect) {
    useAuthStore.getState().logout();
    throw {
      message: "Session expired. Please log in again.",
      status: 401,
    } as ApiError;
  }

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ message: "An error occurred." }));
    throw { ...error, status: response.status } as ApiError;
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: "POST",
      body: JSON.stringify(body),
    }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
};
