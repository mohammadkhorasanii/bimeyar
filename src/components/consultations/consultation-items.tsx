import Link from "next/link";
import type { ConsultationSummary } from "@/lib/api/consultations";
import { methodLabels } from "@/lib/consultations";
import { formatJalaliDate, formatToman } from "@/lib/format";
import { StatusBadge } from "./status-badge";

type Item = ConsultationSummary & { client?: { full_name: string } };

export function ConsultationItems({
  items,
  basePath,
}: {
  items: Item[];
  /** Where the page of a request is, without its id. */
  basePath: string;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li key={item.id} className="py-5">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <Link
              href={`${basePath}/${item.id}`}
              className="min-w-0 font-semibold break-words text-navy-800 underline underline-offset-4 hover:text-navy-950"
            >
              <bdi>{item.subject}</bdi>
            </Link>
            <StatusBadge status={item.status} />
          </div>
          <p className="mt-2 text-sm break-words text-muted">
            {item.client && (
              <>
                <bdi className="font-semibold text-ink">
                  {item.client.full_name}
                </bdi>
                ،{" "}
              </>
            )}
            {methodLabels[item.method]}، ثبت در{" "}
            {formatJalaliDate(item.created_at)}
            {item.amount_rial !== null &&
              `، هزینه ${formatToman(item.amount_rial)}`}
          </p>
        </li>
      ))}
    </ul>
  );
}
