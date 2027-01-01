import { LiveContent } from "@/components/ui/live-content";
import { getFaqs } from "@/lib/content";

export function FaqList() {
  return (
    <LiveContent load={getFaqs}>
      {(faqs) => (
        <div className="max-w-3xl divide-y divide-line border-y border-line">
          {faqs.map((faq) => (
            <details key={faq.id} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-navy-950 [&::-webkit-details-marker]:hidden">
                {faq.question}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  className="size-5 shrink-0 text-navy-600 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 8l5 5 5-5" />
                </svg>
              </summary>
              <p className="pb-5 text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      )}
    </LiveContent>
  );
}
