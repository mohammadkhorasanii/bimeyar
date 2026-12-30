import type { Metadata } from "next";
import { ArticleList } from "@/components/sections/article-list";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "مقررات و بخشنامه های بیمه ای",
  description:
    "مطالب آموزشی و مقررات تأمین اجتماعی با ذکر منبع قانونی و تاریخ به‌روزرسانی.",
};

export default function ArticlesPage() {
  return (
    <>
      <PageHeader
        title="مقررات و بخشنامه های بیمه ای"
        description="مطالب آموزشی درباره امور بیمه‌ای تأمین اجتماعی."
      />
      <Section
        title="آخرین مطالب"
        description="مقررات ممکن است پس از تاریخ به‌روزرسانی هر مطلب تغییر کنند. پیش از اقدام، تاریخ و منبع آن را بررسی کنید."
      >
        <ArticleList />
      </Section>
    </>
  );
}
