import type { ReactNode } from "react";
import type { ApiError } from "@/lib/api/client";

/** White box of the panel. */
export function Panel({ children }: { children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-line bg-white p-6">
      {children}
    </section>
  );
}

/** Shown in place of data that is loading or could not be loaded. */
export function PanelStatus({ error }: { error: ApiError | null }) {
  return error ? (
    <p role="alert">{error.message}</p>
  ) : (
    <p role="status">در حال بارگذاری…</p>
  );
}
