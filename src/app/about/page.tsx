import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button-link";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "درباره مشاور",
  description: "معرفی کوتاه مشاور امور بیمه‌ای تأمین اجتماعی.",
};

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="درباره مشاور"
        description="بازنشسته سازمان تأمین اجتماعی با سابقه کار در بخش وصول حق بیمه."
      />
      <Section title="سابقه و زمینه کاری">
        <div className="max-w-3xl space-y-4 text-lg">
          <p>
            مشاور این مجموعه پیش از بازنشستگی در بخش وصول حق بیمه سازمان تأمین اجتماعی
            فعالیت کرده است و اکنون به‌صورت مستقل به بیمه‌شدگان و کارفرمایان
            مشاوره می‌دهد.
          </p>
        </div>
      </Section>
      <Section tone="tinted" title="استقلال از سازمان تأمین اجتماعی">
        <p className="max-w-3xl">
          مشاور در حال حاضر کارمند یا نماینده سازمان تأمین اجتماعی نیست و از طرف
          آن سخن نمی‌گوید. مشاوره‌ها نظر کارشناسی هستند و جایگزین پاسخ یا تصمیم
          رسمی سازمان نمی‌شوند.
        </p>
        <div className="mt-8">
          <ButtonLink href="/services">دیدن خدمات مشاوره</ButtonLink>
        </div>
      </Section>
    </>
  );
}
