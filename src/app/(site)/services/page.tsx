import type { Metadata } from "next";
import { MethodList } from "@/components/sections/method-list";
import { ServiceList } from "@/components/sections/service-list";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "خدمات مشاوره",
  description:
    "موضوعات قابل مشاوره در امور تأمین اجتماعی و روش‌های آنلاین، تلفنی و حضوری.",
};

export default function ServicesPage() {
  return (
    <>
      <PageHeader
        title="خدمات مشاوره"
        description="برای بیمه‌شدگان، کارفرمایان و شرکت‌هایی که درباره امور تأمین اجتماعی پرسش دارند."
      />
      <Section title="موضوعات مشاوره">
        <ServiceList />
      </Section>
      <Section
        tone="tinted"
        title="روش‌های مشاوره"
        description="هزینه هر مشاوره پس از بررسی درخواست و پیش از پرداخت اعلام می‌شود."
      >
        <MethodList />
      </Section>
    </>
  );
}
