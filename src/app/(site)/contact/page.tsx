import type { Metadata } from "next";
import { ContactDetails } from "@/components/sections/contact-details";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "تماس با ما",
  description: "راه‌های ارتباطی و ساعات پاسخ‌گویی.",
};

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="تماس با ما"
        description="راه‌های ارتباطی برای پرسش‌های عمومی درباره خدمات مشاوره."
      />
      <Section title="اطلاعات تماس">
        <div className="max-w-2xl">
          <ContactDetails />
        </div>
      </Section>
    </>
  );
}
