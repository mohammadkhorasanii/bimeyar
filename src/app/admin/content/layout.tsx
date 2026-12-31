import { TabNav } from "@/components/admin/tab-nav";

const items = [
  { href: "/admin/content", label: "معرفی و تماس" },
  { href: "/admin/content/methods", label: "روش‌های مشاوره" },
  { href: "/admin/content/services", label: "خدمات" },
  { href: "/admin/content/faqs", label: "پرسش‌ها" },
  { href: "/admin/content/articles", label: "مقررات و بخشنامه‌ها" },
];

export default function ContentLayout({
  children,
}: LayoutProps<"/admin/content">) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">محتوای سایت</h1>
      <TabNav label="بخش‌های محتوا" items={items} />
      {children}
    </>
  );
}
