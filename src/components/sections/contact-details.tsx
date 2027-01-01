import type { ReactNode } from "react";
import { LiveContent } from "@/components/ui/live-content";
import type { components } from "@/lib/api/schema";
import { getSite } from "@/lib/content";

const pending = "به‌زودی اعلام می‌شود";

type Tone = "light" | "dark";

export function ContactDetails({ tone = "light" }: { tone?: Tone }) {
  return (
    <LiveContent load={getSite}>
      {({ contact }) => <Details contact={contact} tone={tone} />}
    </LiveContent>
  );
}

function Details({
  contact: { phone, email, address, hours },
  tone,
}: {
  contact: components["schemas"]["ContactInfo"];
  tone: Tone;
}) {
  const rows: { label: string; value: ReactNode }[] = [
    {
      label: "تلفن",
      value: phone && (
        <a href={`tel:${phone}`} dir="ltr" className="hover:underline">
          {phone}
        </a>
      ),
    },
    {
      label: "ایمیل",
      value: email && (
        <a href={`mailto:${email}`} dir="ltr" className="hover:underline">
          {email}
        </a>
      ),
    },
    { label: "نشانی", value: address },
    { label: "ساعات پاسخ‌گویی", value: hours },
  ];

  const isDark = tone === "dark";

  return (
    <dl className={`divide-y ${isDark ? "divide-white/15" : "divide-line"}`}>
      {rows.map((row) => (
        <div key={row.label} className="flex gap-4 py-2.5">
          <dt className="w-32 shrink-0">{row.label}</dt>
          <dd
            className={`min-w-0 font-medium break-words ${isDark ? "text-white" : "text-navy-950"}`}
          >
            {row.value || pending}
          </dd>
        </div>
      ))}
    </dl>
  );
}
