import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Site = Schemas["Site"];
export type Method = Schemas["ConsultationMethod"];
export type AdminService = Schemas["AdminService"];
export type AdminFaq = Schemas["AdminFaq"];
export type AdminArticle = Schemas["AdminArticle"];

// The public endpoints, without the cache of `src/lib/content.ts`.
export const readSite = () => request<Site>("GET", "site/");
export const readMethods = () => request<Method[]>("GET", "methods/");

export const updateSite = (site: Site) =>
  request<Site>("PUT", "admin/site/", site);

export const updateMethod = (
  id: Method["id"],
  changes: Schemas["UpdateMethodRequest"],
) => request<Method>("PATCH", `admin/methods/${id}/`, changes);

/** Creates the item when `id` is `null`. */
const save =
  <Input>(path: string) =>
  (id: number | null, input: Input) =>
    id === null
      ? request("POST", path, input)
      : request("PUT", `${path}${id}/`, input);

const remove = (path: string) => (id: number) =>
  request("DELETE", `${path}${id}/`);

const SERVICES = "admin/services/";
export const listServices = () => request<AdminService[]>("GET", SERVICES);
export const saveService = save<Schemas["ServiceInput"]>(SERVICES);
export const deleteService = remove(SERVICES);

const FAQS = "admin/faqs/";
export const listFaqs = () => request<AdminFaq[]>("GET", FAQS);
export const saveFaq = save<Schemas["FaqInput"]>(FAQS);
export const deleteFaq = remove(FAQS);

const ARTICLES = "admin/articles/";
export const listArticles = (page: number) =>
  request<Schemas["AdminArticlePage"]>("GET", `${ARTICLES}?page=${page}`);
export const saveArticle = save<Schemas["ArticleInput"]>(ARTICLES);
export const deleteArticle = remove(ARTICLES);
