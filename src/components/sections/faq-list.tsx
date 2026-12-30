import { getFaqs } from "@/lib/content";

const tones = {
  light: {
    list: "divide-line border-line",
    question: "text-navy-950",
    icon: "text-navy-600",
    answer: "text-muted",
  },
  dark: {
    list: "divide-white/15 border-white/15",
    question: "text-white",
    icon: "text-navy-200",
    answer: "text-navy-200",
  },
};

export async function FaqList({
  tone = "light",
}: {
  tone?: keyof typeof tones;
}) {
  const faqs = await getFaqs();
  const colors = tones[tone];

  return (
    <div className={`max-w-3xl divide-y border-y ${colors.list}`}>
      {faqs.map((faq) => (
        <details key={faq.id} className="group">
          <summary
            className={`flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden ${colors.question}`}
          >
            {faq.question}
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className={`size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none ${colors.icon}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 8l5 5 5-5" />
            </svg>
          </summary>
          <p className={`pb-5 ${colors.answer}`}>{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
