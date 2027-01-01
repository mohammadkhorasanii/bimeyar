export function UploadProgress({
  name,
  value,
}: {
  name: string;
  /** Sent part, from 0 to 1. */
  value: number;
}) {
  return (
    <progress
      value={value}
      aria-label={`بارگذاری ${name}`}
      className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full bg-navy-100 [&::-moz-progress-bar]:bg-navy-700 [&::-webkit-progress-bar]:bg-navy-100 [&::-webkit-progress-value]:bg-navy-700"
    />
  );
}
