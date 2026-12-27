import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";

export function AuthCard({
  title,
  alternative,
  children,
}: {
  title: string;
  /** Link to the other account page, shown below the form. */
  alternative: { question: string; href: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="h-full bg-navy-50 py-12 sm:py-20">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 sm:p-8">
          <h1 className="mb-6 text-2xl font-bold text-navy-950">{title}</h1>
          {children}
          <p className="mt-6 border-t border-line pt-5 text-muted">
            {alternative.question}{" "}
            <Link
              href={alternative.href}
              className="inline-block font-semibold text-navy-700 underline underline-offset-4 hover:text-navy-900"
            >
              {alternative.label}
            </Link>
          </p>
        </div>
      </Container>
    </div>
  );
}
