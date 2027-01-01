import { TabNav } from "@/components/admin/tab-nav";

const items = [
  { href: "/admin/payments", label: "رسیدها" },
  { href: "/admin/payments/settings", label: "تنظیمات پرداخت" },
];

export default function PaymentsLayout({
  children,
}: LayoutProps<"/admin/payments">) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">پرداخت‌ها</h1>
      <TabNav label="بخش‌های پرداخت" items={items} />
      {children}
    </>
  );
}
