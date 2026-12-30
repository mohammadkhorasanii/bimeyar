import { EmptyState } from "@/components/ui/empty-state";
import { LiveContent } from "@/components/ui/live-content";
import type { components } from "@/lib/api/schema";
import { getArticles } from "@/lib/content";
import { formatJalaliDate } from "@/lib/format";

export function ArticleList({ limit }: { limit?: number }) {
  return (
    <LiveContent load={() => getArticles(limit)}>
      {({ results }) => <Articles articles={results} />}
    </LiveContent>
  );
}

function Articles({
  articles,
}: {
  articles: components["schemas"]["ArticleSummary"][];
}) {
  if (articles.length === 0) {
    return (
      <EmptyState
        title="هنوز مقاله‌ای منتشر نشده است"
        description="مقالات پس از بررسی منبع قانونی، همراه با تاریخ آخرین به‌روزرسانی در این بخش منتشر می‌شوند."
      />
    );
  }

  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {articles.map((article) => (
        <li
          key={article.slug}
          className="flex flex-col rounded-lg border border-line bg-white p-6"
        >
          <h3 className="text-lg font-bold text-navy-950">{article.title}</h3>
          <p className="mt-2 grow text-muted">{article.summary}</p>
          <dl className="mt-5 space-y-1 border-t border-line pt-4 text-sm">
            {article.legal_source && (
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">منبع قانونی:</dt>
                <dd>
                  {article.legal_source.url ? (
                    <a
                      href={article.legal_source.url}
                      rel="noopener noreferrer"
                      className="text-navy-700 underline"
                    >
                      {article.legal_source.title}
                    </a>
                  ) : (
                    article.legal_source.title
                  )}
                </dd>
              </div>
            )}
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">آخرین به‌روزرسانی:</dt>
              <dd>
                <time dateTime={article.updated_at}>
                  {formatJalaliDate(article.updated_at)}
                </time>
              </dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
