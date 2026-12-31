import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { LiveContent } from "@/components/ui/live-content";
import type { components } from "@/lib/api/schema";
import { getArticles } from "@/lib/content";
import { ArticleFacts } from "./article-facts";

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
          <h3 className="text-lg font-bold text-navy-950">
            <Link
              href={`/articles/${article.slug}`}
              className="hover:underline"
            >
              {article.title}
            </Link>
          </h3>
          <p className="mt-2 grow text-muted">{article.summary}</p>
          <ArticleFacts article={article} />
        </li>
      ))}
    </ul>
  );
}
