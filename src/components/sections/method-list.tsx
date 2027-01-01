import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { LiveContent } from "@/components/ui/live-content";
import type { components } from "@/lib/api/schema";
import { methodLabels, type ConsultationMethodId } from "@/lib/consultations";
import { getConsultationMethods } from "@/lib/content";

const iconPaths: Record<ConsultationMethodId, string> = {
  online: "M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5",
  phone:
    "M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z",
  in_person:
    "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};

export function MethodList() {
  return (
    <LiveContent load={getConsultationMethods}>
      {(methods) => <Methods methods={methods} />}
    </LiveContent>
  );
}

function Methods({
  methods,
}: {
  methods: components["schemas"]["ConsultationMethod"][];
}) {
  if (!methods.some((method) => method.is_enabled)) {
    return (
      <EmptyState
        title="در حال حاضر درخواست جدید پذیرفته نمی‌شود"
        description="لطفاً بعداً دوباره به این صفحه سر بزنید."
      />
    );
  }

  return (
    <ul className="grid gap-5 lg:grid-cols-3">
      {methods.map((method) => (
        <li
          key={method.id}
          className={`flex flex-col rounded-lg p-6 ${method.is_enabled ? "on-dark bg-navy-950 text-navy-200" : "border border-line bg-navy-50 text-muted"}`}
        >
          <div className="flex items-center gap-3">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-7 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={iconPaths[method.id]} />
            </svg>
            <h3
              className={`text-xl font-bold ${method.is_enabled ? "text-white" : "text-navy-950"}`}
            >
              {method.title}
            </h3>
          </div>
          <p className="mt-3 grow">{method.description}</p>
          {method.is_enabled ? (
            <>
              <ol className="mt-5 mb-6 list-inside list-[persian] space-y-1 border-t border-white/15 pt-4 font-medium text-white marker:text-navy-200">
                {method.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <ButtonLink href={`/request/${method.id}`} variant="inverse">
                درخواست {methodLabels[method.id]}
              </ButtonLink>
            </>
          ) : (
            <p className="mt-5 border-t border-line pt-4 font-semibold text-navy-900">
              این روش موقتاً در دسترس نیست.
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
