import { Advantages } from "@/components/sections/advantages";
import { ArticleList } from "@/components/sections/article-list";
import { ContactDetails } from "@/components/sections/contact-details";
import { FaqList } from "@/components/sections/faq-list";
import { Hero } from "@/components/sections/hero";
import { MethodList } from "@/components/sections/method-list";
import { ServiceList } from "@/components/sections/service-list";
import { Section } from "@/components/ui/section";

export default function HomePage() {
  return (
    <>
      <Hero />

      <Section
        id="methods"
        title="سه روش برای دریافت مشاوره"
        description="هر روش جداگانه ثبت و بررسی می‌شود. روشی را انتخاب کنید که با شرایط شما سازگارتر است."
      >
        <MethodList />
      </Section>

      <Section
        id="about"
        tone="navy"
        title="درباره مشاور"
      >
        <p className="max-w-3xl text-lg">
          مشاور این مجموعه بازنشسته سازمان تأمین اجتماعی است و پیش از این در واحد وصول حق بیمه ( درآمد ) بعنوان رئیس‌ واحد وصول حق اشتغال بکار داشته است
        </p>
      </Section>

      <Section
        id="services"
        title="در چه موضوعاتی می‌توانید مشاوره بگیرید؟"
      >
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

      <Section
        id="faq"
        tone="navy"
        title="پرسش‌های متداول"
      >
        <FaqList tone="dark" />
      </Section>

      <Section id="contact" title="تماس با ما">
        <div className="max-w-2xl">
          <ContactDetails />
        </div>
      </Section>
    </>
  );
}
