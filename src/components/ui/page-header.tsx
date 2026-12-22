import { Container } from "./container";

export function PageHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="border-b border-line bg-navy-50 py-12 sm:py-16">
      <Container>
        <h1 className="text-3xl leading-relaxed font-bold text-navy-950 sm:text-4xl sm:leading-relaxed">
          {title}
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">{description}</p>
      </Container>
    </div>
  );
}
