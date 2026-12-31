import { ContentNav } from "@/components/admin/content-nav";

export default function ContentLayout({
  children,
}: LayoutProps<"/admin/content">) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">محتوای سایت</h1>
      <ContentNav />
      {children}
    </>
  );
}
