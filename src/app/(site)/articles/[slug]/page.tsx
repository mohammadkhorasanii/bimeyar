import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleFacts } from "@/components/sections/article-facts";
import { Container } from "@/components/ui/container";
import { LiveContent } from "@/components/ui/live-content";
import type { components } from "@/lib/api/schema";
import { articleBodyClassName } from "@/lib/article-body";
import { getArticle } from "@/lib/content";

type Props = PageProps<"/articles/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  // The page itself tells the visitor when the backend is down.
  const article = await getArticle(slug).catch(() => null);
  return article
    ? { title: article.title, description: article.summary }
    : { title: "مقررات و بخشنامه های بیمه ای" };
}

export default function ArticlePage({ params }: Props) {
  return (
    <Container className="py-12 sm:py-16">
      <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
        <ArticleContent params={params} />
      </Suspense>
    </Container>
  );
}

async function ArticleContent({ params }: Pick<Props, "params">) {
  const { slug } = await params;

  return (
    <LiveContent load={() => getArticle(slug)}>
      {(article) => (article ? <Article article={article} /> : notFound())}
    </LiveContent>
  );
}

function Article({ article }: { article: components["schemas"]["Article"] }) {
  return (
    <article className="max-w-3xl">
      <h1 className="text-3xl leading-relaxed font-bold break-words text-navy-950">
        {article.title}
      </h1>
      <p className="mt-3 text-lg break-words text-muted">{article.summary}</p>
      <ArticleFacts article={article} />
      <div
        className={`mt-8 ${articleBodyClassName}`}
        // The backend only stores HTML that it has sanitized.
        dangerouslySetInnerHTML={{ __html: article.body_html }}
      />
      <p className="mt-10 rounded-md bg-navy-50 p-4">
        مقررات ممکن است پس از تاریخ به‌روزرسانی این مطلب تغییر کنند. پیش از
        اقدام، تاریخ و منبع آن را بررسی کنید.
      </p>
    </article>
  );
}
