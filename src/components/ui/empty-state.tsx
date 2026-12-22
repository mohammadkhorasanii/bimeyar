export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-navy-200 bg-white px-6 py-10">
      <p className="font-semibold text-navy-950">{title}</p>
      <p className="mt-1 max-w-2xl text-muted">{description}</p>
    </div>
  );
}
