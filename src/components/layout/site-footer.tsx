import { ContactDetails } from "@/components/sections/contact-details";
import { Container } from "@/components/ui/container";
import { HashLink } from "@/components/ui/hash-link";
import { navigation, siteConfig } from "@/lib/site-config";
import { MessengerLinks } from "./messenger-links";

export function SiteFooter() {
  return (
    <footer className="on-dark bg-navy-950 text-navy-200">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.3fr_1fr_1.3fr]">
        <div>
          <p className="text-lg font-bold text-white">{siteConfig.brandName}</p>
          <p className="mt-3 max-w-sm">{siteConfig.description}</p>
          <MessengerLinks />
        </div>
        <nav aria-label="پیوندهای پایین صفحه">
          <h2 className="font-semibold text-white">دسترسی سریع</h2>
          <ul className="mt-3">
            {navigation.map((item) => (
              <li key={item.sectionId}>
                <HashLink
                  href={`/#${item.sectionId}`}
                  className="inline-block py-1 hover:text-white hover:underline"
                >
                  {item.label}
                </HashLink>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="mb-3 font-semibold text-white">اطلاعات تماس</h2>
          <ContactDetails tone="dark" />
        </div>
      </Container>
      <div className="border-t border-white/15">
        <Container className="py-5 text-sm">
          این وب‌سایت خدمات مشاوره خصوصی ارائه می‌دهد و به سازمان تأمین اجتماعی
          وابسته نیست.
        </Container>
      </div>
    </footer>
  );
}
