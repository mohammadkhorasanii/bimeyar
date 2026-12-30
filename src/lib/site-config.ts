export const siteConfig = {
  // Placeholder until the real brand name is provided through the environment.
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "تامـیـن یـار",
  title: "مشاوره امور بیمه‌ای تأمین اجتماعی",
  description:
    "مشاوره تخصصی در امور بیمه‌ای تأمین اجتماعی به سه روش آنلاین، تلفنی و حضوری.",
};

/**
 * The header and footer scroll to `sectionId` on the homepage. On other pages
 * the item whose `page` is open is marked as current.
 */
export const navigation = [
  { sectionId: "home", page: "/", label: "صفحه اصلی" },
  { sectionId: "services", page: "/services", label: "خدمات مشاوره" },
  { sectionId: "about", page: "/about", label: "درباره مشاور" },
  { sectionId: "articles", page: "/articles", label: "مقررات و بخشنامه های بیمه ای" },
];

export type MessengerId = "bale" | "eitaa" | "rubika";

/** Icons without a `url` are shown but not linked. */
export const messengers: {
  id: MessengerId;
  label: string;
  url: string | null;
}[] = [
  { id: "bale", label: "بله", url: null },
  { id: "eitaa", label: "ایتا", url: null },
  { id: "rubika", label: "روبیکا", url: null },
];
