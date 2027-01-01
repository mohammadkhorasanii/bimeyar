import type { ReactNode } from "react";
import { FileList } from "@/components/files/file-list";
import type { Consultation } from "@/lib/api/consultations";
import { appointmentStatusLabels, formatAppointment } from "@/lib/appointments";
import { getStatusText, methodLabels } from "@/lib/consultations";
import { formatJalaliDateTime, formatToman } from "@/lib/format";
import { paymentStatusLabels } from "@/lib/payments";
import { StatusBadge } from "./status-badge";

const applicantLabels = { individual: "شخص حقیقی", company: "شرکت یا کارگاه" };

/** What the client and the staff both see of a request. */
export function RequestOverview({
  consultation,
  statusDescription,
  details,
}: {
  consultation: Consultation;
  statusDescription?: string;
  /** More `Detail` items. */
  details?: ReactNode;
}) {
  const reason =
    consultation.rejection_reason ?? consultation.cancellation_reason;

  return (
    <>
      <div>
        <StatusBadge status={consultation.status} />
        <h1 className="mt-4 text-2xl leading-relaxed font-bold break-words text-navy-950">
          <bdi>{consultation.subject}</bdi>
        </h1>
        {statusDescription && (
          <p role="status" className="mt-2">
            {statusDescription}
          </p>
        )}
        {reason && (
          <p className="mt-3 rounded-md bg-navy-50 p-4 break-words whitespace-pre-line">
            <span className="font-semibold text-navy-950">توضیح: </span>
            {reason}
          </p>
        )}
      </div>

      <dl className="grid gap-5 sm:grid-cols-2">
        {details}
        <Detail label="روش">{methodLabels[consultation.method]}</Detail>
        {consultation.applicant_type && (
          <Detail label="نوع متقاضی">
            {applicantLabels[consultation.applicant_type]}
          </Detail>
        )}
        <Detail label="هزینه">
          {consultation.amount_rial === null
            ? "هنوز اعلام نشده"
            : formatToman(consultation.amount_rial)}
        </Detail>
        {consultation.payment && (
          <Detail label="پرداخت">
            {paymentStatusLabels[consultation.payment.status]}
            {consultation.payment.reference && (
              <span className="block text-sm font-normal">
                شماره پیگیری: <bdi>{consultation.payment.reference}</bdi>
              </span>
            )}
          </Detail>
        )}
        {consultation.appointment && (
          <Detail
            label={`زمان نوبت (${appointmentStatusLabels[consultation.appointment.status]})`}
          >
            {formatAppointment(consultation.appointment)}
          </Detail>
        )}
        {consultation.appointment?.location && (
          <Detail label="مکان">
            {consultation.appointment.location.title}
            <span className="block font-normal whitespace-pre-line">
              {consultation.appointment.location.address}
            </span>
          </Detail>
        )}
        <Detail label="تاریخ ثبت">
          {formatJalaliDateTime(consultation.created_at)}
        </Detail>
      </dl>

      <section>
        <h2 className="font-bold text-navy-950">شرح مسئله</h2>
        <p className="mt-2 break-words whitespace-pre-line">
          {consultation.description}
        </p>
      </section>

      {consultation.files.length > 0 && (
        <section>
          <h2 className="mb-2 font-bold text-navy-950">مدارک</h2>
          <FileList files={consultation.files} />
        </section>
      )}

      <section>
        <h2 className="font-bold text-navy-950">روند درخواست</h2>
        <ol className="mt-3 space-y-3 border-r-2 border-navy-200 pr-4">
          {consultation.status_history.map((change) => (
            <li key={change.changed_at}>
              <span className="font-semibold text-navy-900">
                {getStatusText(change.status).label}
              </span>
              <span className="block text-sm text-muted">
                {formatJalaliDateTime(change.changed_at)}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export function Detail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold break-words text-navy-950">{children}</dd>
    </div>
  );
}
