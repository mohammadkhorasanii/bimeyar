"use client";

import { useCallback, type ReactNode } from "react";
import {
  getSchedule,
  getWeek,
  type ScheduledMethodId,
} from "@/lib/api/scheduling";
import { useApiData } from "@/lib/api/use-api-data";
import { Panel, PanelStatus } from "./admin-panel";
import { BlockedPeriods, DateWindows } from "./schedule-exceptions";
import { ScheduleSettingsForm } from "./schedule-settings-form";
import { WeeklyForm } from "./weekly-form";

/** Everything that decides which times of a method are free. */
export function Schedule({ method }: { method: ScheduledMethodId }) {
  return (
    <div className="grid gap-6">
      <Section
        title="برنامه هفتگی"
        description="ساعت‌هایی که هر هفته تکرار می‌شوند. تا وقتی بازه‌ای ثبت نشود، متقاضی زمانی نمی‌بیند."
      >
        <Week method={method} />
      </Section>
      <Section
        title="روزها و ساعت‌های بسته"
        description="تعطیلی یا کاری که در آن نوبت داده نمی‌شود. بازه‌ای که نوبت دارد بسته نمی‌شود."
      >
        <BlockedPeriods method={method} />
      </Section>
      <Section
        title="تاریخ‌های ویژه"
        description="در این تاریخ‌ها، ساعت‌های زیر جای برنامه هفتگی را می‌گیرند."
      >
        <DateWindows method={method} />
      </Section>
      <Section title="تنظیمات نوبت">
        <Settings method={method} />
      </Section>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Panel>
      <h2 className="text-lg font-bold text-navy-950">{title}</h2>
      {description && <p className="mt-1 text-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </Panel>
  );
}

function Week({ method }: { method: ScheduledMethodId }) {
  const load = useCallback(() => getWeek(method), [method]);
  const { data, error } = useApiData(load);
  if (!data) return <PanelStatus error={error} />;
  return <WeeklyForm method={method} windows={data} />;
}

function Settings({ method }: { method: ScheduledMethodId }) {
  const load = useCallback(() => getSchedule(method), [method]);
  const { data, error } = useApiData(load);
  if (!data) return <PanelStatus error={error} />;
  return <ScheduleSettingsForm settings={data} />;
}
