import type { Metadata } from "next";
import { FaqList } from "@/components/sections/faq-list";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "پرسش‌های متداول",
  description: "پاسخ پرسش‌های رایج درباره روند، هزینه و روش‌های مشاوره.",
};

export default function FaqPage() {
  return (
    <>
      <PageHeader
        title="پرسش‌های متداول"
        description="پاسخ پرسش‌های رایج درباره روند دریافت مشاوره."
      />
      <Section title="روند، هزینه و روش‌ها">
        <FaqList />
      </Section>
    </>
  );
}
