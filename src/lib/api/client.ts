import type { components } from "./schema";

const BASE_PATH = "/api/v1/";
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
    if (!readCsrfToken()) await send("auth/csrf/", { method: "GET" });
    headers["X-CSRFToken"] = readCsrfToken();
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

  // A proxy in front of a stopped backend does not answer in our format.
  const body = await response.json().catch(() => null);
  throw new ApiError(
    body?.error,
    Number(response.headers.get("Retry-After")) || null,
  );
}

/** Read every time because the backend replaces the token at login. */
function readCsrfToken(): string {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]*)/)?.[1] ?? "";
}
