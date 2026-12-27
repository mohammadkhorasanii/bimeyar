export const siteConfig = {
  // Placeholder until the real brand name is provided through the environment.
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "تامـیـن یـار",
  title: "مشاوره امور بیمه‌ای تأمین اجتماعی",
  description:
    "مشاوره تخصصی در امور بیمه‌ای تأمین اجتماعی به سه روش آنلاین، تلفنی و حضوری.",
};

/**
 * The header scrolls to `sectionId` on the homepage; the footer links to the
 * full page at `page`.
 */
export const navigation = [
  { sectionId: "home", page: "/", label: "صفحه اصلی" },
  { sectionId: "services", page: "/services", label: "خدمات مشاوره" },
  { sectionId: "about", page: "/about", label: "درباره مشاور" },
  { sectionId: "articles", page: "/articles", label: "مقررارت و بخشنامه های حوزه ی بیمه ای" },
  { sectionId: "faq", page: "/faq", label: "پرسش‌های متداول" },
  { sectionId: "contact", page: "/contact", label: "تماس با ما" },
];
