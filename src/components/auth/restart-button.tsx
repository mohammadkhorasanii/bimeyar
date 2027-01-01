export function RestartButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 min-h-11 font-semibold text-navy-700 underline underline-offset-4 hover:text-navy-900"
    >
      {label}
    </button>
  );
}
