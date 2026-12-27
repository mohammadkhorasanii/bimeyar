export const siteConfig = {
  // Placeholder until the real brand name is provided through the environment.
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "تامـیـن یـار",
  title: "مشاوره امور بیمه‌ای تأمین اجتماعی",
  description:
    "مشاوره تخصصی در امور بیمه‌ای تأمین اجتماعی به سه روش آنلاین، تلفنی و حضوری.",
};

export const navigation = [
  { href: "/", label: "صفحه اصلی" },
  { href: "/services", label: "خدمات مشاوره" },
  { href: "/about", label: "درباره مشاور" },
  { href: "/articles", label: "مقررارت و بخشنامه های حوزه ی بیمه ای" },
  { href: "/faq", label: "پرسش‌های متداول" },
  { href: "/contact", label: "تماس با ما" },
];
