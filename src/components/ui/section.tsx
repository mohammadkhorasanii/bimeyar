import type { ReactNode } from "react";
import { Container } from "./container";

export function Section({
  id,
  title,
  description,
  action,
  tone = "white",
  children,
}: {
  id?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: "white" | "tinted";
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`py-16 sm:py-20 ${tone === "tinted" ? "bg-navy-50" : ""}`}
    >
      <Container>
        <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-2xl leading-relaxed font-bold text-navy-950 sm:text-3xl sm:leading-relaxed">
              {title}
            </h2>
            {description && <p className="mt-2 text-muted">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {children}
      </Container>
    </section>
  );
}
