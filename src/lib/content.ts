import { cacheLife } from "next/cache";
import type { components } from "./api/schema";
import { backendUrl } from "./backend-url";

type Schemas = components["schemas"];

/*
 * Public site content, read from the backend by Server Components. Render it
 * through `LiveContent`, which handles loading and a backend that is down.
 */

async function getPublic<T>(path: string, isOptional = false): Promise<T> {
  "use cache";
  cacheLife("minutes");

  const response = await fetch(`${backendUrl}/api/v1/${path}`, {
    // This request does not pass the proxy, which would add the header.
    headers: { "X-Forwarded-Proto": "https" },
    signal: AbortSignal.timeout(5000),
  });
  // Only for a `T` that includes `null`.
  if (isOptional && response.status === 404) return null as T;
  if (!response.ok) throw new Error(`GET ${path} answered ${response.status}`);
  return response.json();
}

export const getSite = () => getPublic<Schemas["Site"]>("site/");

export const getConsultationMethods = () =>
  getPublic<Schemas["ConsultationMethod"][]>("methods/");

export const getServices = () => getPublic<Schemas["Service"][]>("services/");

export const getFaqs = () => getPublic<Schemas["Faq"][]>("faqs/");

export const getArticles = (limit = 100) =>
  getPublic<Schemas["ArticleSummaryPage"]>(`articles/?page_size=${limit}`);

/** `null` when there is no published article with this slug. */
export async function getArticle(slug: string) {
  return /^[a-z0-9-]{1,100}$/.test(slug)
    ? getPublic<Schemas["Article"] | null>(`articles/${slug}/`, true)
    : null;
}
