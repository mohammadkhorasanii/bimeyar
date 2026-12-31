"use client";

import { useCallback, useState } from "react";
import { type FieldErrors } from "@/components/auth/use-form";
import { Pagination } from "@/components/ui/pagination";
import { Checkbox, TextArea, TextField } from "@/components/ui/text-field";
import {
  deleteArticle,
  listArticles,
  saveArticle,
  type AdminArticle,
} from "@/lib/api/admin-content";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDate } from "@/lib/format";
import { readText, requireFields } from "@/lib/validation";
import { Panel, PanelStatus } from "./admin-panel";
import { ItemManager } from "./item-manager";
import { RichTextField } from "./rich-text-field";

export function ArticleManager() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => listArticles(page), [page]);
  const { data, error, reload } = useApiData(load);

  return (
    <Panel>
      {!data ? (
        <PanelStatus error={error} />
      ) : (
        <>
          <ItemManager
            items={data.results}
            itemName="مطلب"
            onChange={reload}
            summary={(article) => <Summary article={article} />}
            fields={(article, errors) => (
              <Fields article={article} errors={errors} />
            )}
            validate={validate}
            save={(id, form) => saveArticle(id, readArticle(form))}
            remove={deleteArticle}
          />
          <Pagination data={data} onChange={setPage} />
        </>
      )}
    </Panel>
  );
}

function Summary({ article }: { article: AdminArticle }) {
  return (
    <>
      <h3 className="font-semibold text-navy-950">{article.title}</h3>
      <p className="mt-1 text-sm text-muted">
        {article.is_published ? "منتشر شده" : "پیش‌نویس"}، آخرین تغییر{" "}
        {formatJalaliDate(article.updated_at)}
      </p>
    </>
  );
}

function Fields({
  article,
  errors,
}: {
  article: AdminArticle | null;
  errors: FieldErrors;
}) {
  return (
    <>
      <TextField
        label="عنوان"
        name="title"
        maxLength={200}
        required
        autoFocus
        defaultValue={article?.title}
        error={errors.title}
      />
      <TextField
        label="نشانی صفحه به انگلیسی"
        name="slug"
        dir="ltr"
        autoComplete="off"
        maxLength={100}
        required
        defaultValue={article?.slug}
        hint="فقط حروف کوچک انگلیسی، عدد و خط تیره. نمونه: retirement-rules"
        error={errors.slug}
      />
      <TextArea
        label="خلاصه"
        name="summary"
        rows={3}
        maxLength={500}
        required
        defaultValue={article?.summary}
        error={errors.summary}
      />
      <RichTextField
        label="متن"
        name="body_html"
        defaultValue={article?.body_html}
        error={errors.body_html}
      />
      <TextField
        label="منبع قانونی"
        name="legal_source.title"
        autoComplete="off"
        maxLength={300}
        defaultValue={article?.legal_source?.title}
        hint="نام قانون، بخشنامه یا آیین‌نامه. برای انتشار لازم است."
        error={errors["legal_source.title"]}
      />
      <TextField
        label="لینک منبع (اختیاری)"
        name="legal_source.url"
        type="url"
        dir="ltr"
        autoComplete="off"
        maxLength={500}
        defaultValue={article?.legal_source?.url ?? ""}
        error={errors["legal_source.url"]}
      />
      <Checkbox
        name="is_published"
        label="در سایت منتشر شود"
        hint="تا وقتی این گزینه خاموش است، مطلب پیش‌نویس می‌ماند و بازدیدکننده آن را نمی‌بیند."
        defaultChecked={article?.is_published}
      />
    </>
  );
}

function validate(form: FormData): FieldErrors {
  const errors = requireFields(form, ["title", "slug", "summary", "body_html"]);
  const slug = readText(form, "slug");
  const url = readText(form, "legal_source.url");
  const hasSource = Boolean(readText(form, "legal_source.title"));

  if (slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    errors.slug = "فقط حروف کوچک انگلیسی، عدد و خط تیره وارد کنید.";
  }
  if (!hasSource && (form.has("is_published") || url)) {
    errors["legal_source.title"] = "منبع قانونی را وارد کنید.";
  }
  if (url && !/^https?:\/\/\S+$/.test(url)) {
    errors["legal_source.url"] = "لینک باید با https:// شروع شود.";
  }
  return errors;
}

function readArticle(form: FormData) {
  const source = readText(form, "legal_source.title");
  return {
    title: readText(form, "title"),
    slug: readText(form, "slug"),
    summary: readText(form, "summary"),
    body_html: readText(form, "body_html"),
    legal_source: source
      ? { title: source, url: readText(form, "legal_source.url") || null }
      : null,
    is_published: form.has("is_published"),
  };
}
