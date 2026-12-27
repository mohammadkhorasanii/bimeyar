import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { formatNumber } from "@/lib/format";
import { consultationCta, siteConfig } from "@/lib/site-config";

const steps = [
  {
    title: "ثبت درخواست",
    description: "موضوع و شرح کوتاهی از مسئله بیمه‌ای خود را می‌نویسید.",
  },
  {
    title: "بررسی مشاور",
    description: "مشاور مشخص می‌کند که می‌تواند در این موضوع کمک کند یا نه.",
  },
  {
    title: "اعلام هزینه",
    description: "پیش از هر پرداختی، هزینه مشاوره را می‌بینید.",
  },
  {
    title: "پرداخت و مشاوره",
    description: "پس از تأیید پرداخت، مشاوره به روش انتخابی شما انجام می‌شود.",
  },
];

export function Hero() {
  return (
    <section id="home" className="on-dark bg-navy-950 text-white">
      <Container className="grid items-center gap-12 py-16 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-24">
        <div>
          <h1 className="text-3xl leading-[1.6] font-extrabold sm:text-5xl sm:leading-[1.5]">
            {siteConfig.title}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-navy-200">
            مسئله بیمه‌ای خود را با بازنشسته بخش وصول حق بیمه سازمان تأمین اجتماعی در
            میان بگذارید؛ آنلاین، تلفنی یا حضوری.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={consultationCta.href} variant="inverse">
              {consultationCta.label}
            </ButtonLink>
            <ButtonLink href="/#services" variant="inverseOutline">
              خدمات مشاوره
            </ButtonLink>
          </div>
        </div>

        <div className="rounded-lg bg-white p-6 text-ink sm:p-8">
          <h2 className="text-lg font-bold text-navy-950">
            مسیر یک درخواست مشاوره
          </h2>
          <ol className="mt-5">
            {steps.map((step, index) => (
              <li key={step.title} className="group relative flex gap-4 pb-6 last:pb-0">
                <span
                  aria-hidden="true"
                  className="absolute top-9 bottom-0 right-[1.0625rem] w-px bg-navy-200 group-last:hidden"
                />
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-100 font-bold text-navy-800"
                >
                  {formatNumber(index + 1)}
                </span>
                <div>
                  <h3 className="font-bold text-navy-950">{step.title}</h3>
                  <p className="text-muted">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
