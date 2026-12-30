import { getStatusText, type ConsultationStatus } from "@/lib/consultations";

const closed: ConsultationStatus[] = ["rejected", "cancelled", "completed"];

export function StatusBadge({ status }: { status: ConsultationStatus }) {
  const color = closed.includes(status)
    ? "border border-line text-muted"
    : "bg-navy-100 text-navy-900";

  return (
    <span className={`rounded-md px-3 py-1 text-sm font-semibold ${color}`}>
      {getStatusText(status).label}
    </span>
  );
}
