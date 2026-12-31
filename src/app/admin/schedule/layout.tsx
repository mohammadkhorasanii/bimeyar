import { TabNav } from "@/components/admin/tab-nav";

const items = [
  { href: "/admin/schedule", label: "مشاوره تلفنی" },
  { href: "/admin/schedule/in-person", label: "مشاوره حضوری" },
];

export default function ScheduleLayout({
  children,
}: LayoutProps<"/admin/schedule">) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">تقویم کاری</h1>
      <TabNav label="تقویم‌ها" items={items} />
      {children}
    </>
  );
}
