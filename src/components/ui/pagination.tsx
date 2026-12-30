import { formatNumber } from "@/lib/format";
import { Button } from "./button";

/** Previous and next buttons, hidden when everything fits on one page. */
export function Pagination({
  data: { count, page, page_size },
  onChange,
}: {
  data: { count: number; page: number; page_size: number };
  onChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(count / page_size);
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="صفحه‌ها" className="mt-6 flex items-center gap-4">
      <Button
        variant="outline"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        قبلی
      </Button>
      <span>
        {formatNumber(page)} از {formatNumber(pageCount)}
      </span>
      <Button
        variant="outline"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
      >
        بعدی
      </Button>
    </nav>
  );
}
