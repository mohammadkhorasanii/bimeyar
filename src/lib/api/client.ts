import type { components } from "./schema";

export const BASE_PATH = "/api/v1/";
const UNAVAILABLE = "ارتباط با سرور برقرار نشد. کمی بعد دوباره تلاش کنید.";

type ErrorBody = components["schemas"]["Error"]["error"];

export class ApiError extends Error {
  /** `unavailable` when there was no usable answer from the backend. */
  readonly code: string;
  readonly fields: Record<string, string[]>;
  /** Seconds to wait before trying again. */
  readonly retryAfter: number | null;

  constructor(body?: ErrorBody, retryAfter: number | null = null) {
    super(body?.message ?? UNAVAILABLE);
    this.code = body?.code ?? "unavailable";
    this.fields = body?.fields ?? {};
    this.retryAfter = retryAfter;
  }
}

/** Calls the REST API from the browser. `path` is relative to `/api/v1/`. */
export async function request<T = void>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: HeadersInit = {};
  if (method !== "GET") {
    headers["X-CSRFToken"] = await getCsrfToken();
  }
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await send(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (response.status === 204 ? undefined : await response.json()) as T;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(BASE_PATH + path, { ...init, cache: "no-store" });
  } catch {
    throw new ApiError();
  }
  if (response.ok) return response;

  throw readApiError(
    await response.json().catch(() => null),
    response.headers.get("Retry-After"),
  );
}

/** `body` is not in our format when a proxy answers for a stopped backend. */
export function readApiError(body: unknown, retryAfter: string | null) {
  const { error } = (body ?? {}) as { error?: ErrorBody };
  return new ApiError(error, Number(retryAfter) || null);
}

export async function getCsrfToken(): Promise<string> {
  if (!readCsrfToken()) await send("auth/csrf/", { method: "GET" });
  return readCsrfToken();
}

/** Read every time because the backend replaces the token at login. */
function readCsrfToken(): string {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]*)/)?.[1] ?? "";
}
