export const siteConfig = {
  // Placeholder until the real brand name is provided through the environment.
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "تامـیـن یـار",
  title: "مشاوره امور بیمه‌ای تأمین اجتماعی",
  description:
    "مشاوره تخصصی در امور بیمه‌ای تأمین اجتماعی به سه روش آنلاین، تلفنی و حضوری.",
};

/**
 * The footer links to the full page at `page`. The header has fewer items and
 * scrolls to `sectionId` on the homepage.
 */
export const navigation = [
  { sectionId: "home", page: "/", label: "صفحه اصلی" },
  { sectionId: "services", page: "/services", label: "خدمات مشاوره" },
  { sectionId: "about", page: "/about", label: "درباره مشاور" },
  { sectionId: "articles", page: "/articles", label: "مقررات و بخشنامه های بیمه ای" },
  { sectionId: "faq", page: "/faq", label: "پرسش‌های متداول" },
  { sectionId: "contact", page: "/contact", label: "تماس با ما" },
];

const footerOnly = ["faq", "contact"];
export const headerNavigation = navigation.filter(
  ({ sectionId }) => !footerOnly.includes(sectionId),
);
