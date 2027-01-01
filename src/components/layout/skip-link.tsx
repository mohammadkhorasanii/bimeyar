/**
 * Every layout needs its own target id: Next.js keeps visited layouts in the
 * document, hidden, and a link to a shared id could lead to a hidden one.
 */
export function SkipLink({ targetId }: { targetId: string }) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:right-3 focus:z-30 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-ink"
    >
      رفتن به محتوای اصلی
    </a>
  );
}
