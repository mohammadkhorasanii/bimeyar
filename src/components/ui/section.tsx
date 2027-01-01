import type { ReactNode } from "react";
import { Container } from "./container";

const tones = {
  white: "",
  tinted: "bg-navy-50",
  navy: "on-dark bg-navy-950 text-white",
};

export function Section({
  id,
  title,
  description,
  tone = "white",
  children,
}: {
  id?: string;
  title: string;
  description?: string;
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`py-16 sm:py-20 ${tones[tone]}`}
    >
      <Container>
        <div className="mb-10 max-w-2xl">
          <h2
            className={`text-2xl leading-relaxed font-bold sm:text-3xl sm:leading-relaxed ${tone === "navy" ? "text-white" : "text-navy-950"}`}
          >
            {title}
          </h2>
          {description && (
            <p
              className={`mt-2 ${tone === "navy" ? "text-navy-200" : "text-muted"}`}
            >
              {description}
            </p>
          )}
        </div>
        {children}
      </Container>
    </section>
  );
}
