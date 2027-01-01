import { Advantages } from "@/components/sections/advantages";
import { ArticleList } from "@/components/sections/article-list";
import { FaqList } from "@/components/sections/faq-list";
import { Hero } from "@/components/sections/hero";
import { MethodList } from "@/components/sections/method-list";
import { ServiceList } from "@/components/sections/service-list";
import { InitialHashScroll } from "@/components/ui/initial-hash-scroll";
import { LiveContent } from "@/components/ui/live-content";
import { Section } from "@/components/ui/section";
import { getSite } from "@/lib/content";

export default function HomePage() {
  return (
    <>
      <InitialHashScroll />
      <Hero />

      <Section
        id="methods"
        title="سه روش برای دریافت مشاوره"
        description="هر روش جداگانه ثبت و بررسی می‌شود. روشی را انتخاب کنید که با شرایط شما سازگارتر است."
      >
        <MethodList />
      </Section>

      <Section id="about" tone="navy" title="درباره مشاور">
        <LiveContent load={getSite}>
          {({ consultant_bio }) => (
            <p className="max-w-3xl text-lg whitespace-pre-line">
              {consultant_bio}
            </p>
          )}
        </LiveContent>
      </Section>

      <Section id="services" title="در چه موضوعاتی می‌توانید مشاوره بگیرید؟">
        <ServiceList />
      </Section>

      <Section tone="navy" title="مشاوره تخصصی چه کمکی می‌کند؟">
        <Advantages />
      </Section>

      <Section
        id="articles"
        title="مقررات و بخشنامه های بیمه ای"
        description="مطالب آموزشی با ذکر منبع قانونی و تاریخ آخرین به‌روزرسانی."
      >
        <ArticleList limit={3} />
      </Section>

      <Section id="faq" title="پرسش‌های متداول">
        <FaqList />
      </Section>
    </>
  );
}
