import type { components } from "@/lib/api/schema";
import { formatJalaliDate } from "@/lib/format";

/** The legal source and date, which every article is shown with. */
export function ArticleFacts({
  article: { legal_source, updated_at },
}: {
  article: Pick<
    components["schemas"]["ArticleSummary"],
    "legal_source" | "updated_at"
  >;
}) {
  return (
    <dl className="mt-5 space-y-1 border-t border-line pt-4 text-sm">
      {legal_source && (
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted">منبع قانونی:</dt>
          <dd className="min-w-0 break-words">
            {legal_source.url ? (
              <a
                href={legal_source.url}
                rel="noopener noreferrer"
                className="text-navy-700 underline"
              >
                {legal_source.title}
              </a>
            ) : (
              legal_source.title
            )}
          </dd>
        </div>
      )}
      <div className="flex gap-2">
        <dt className="shrink-0 text-muted">آخرین به‌روزرسانی:</dt>
        <dd>
          <time dateTime={updated_at}>{formatJalaliDate(updated_at)}</time>
        </dd>
      </div>
    </dl>
  );
}
