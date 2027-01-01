"use client";

import { use, useCallback, useState } from "react";
import { FormFeedback } from "@/components/auth/form-feedback";
import { useForm } from "@/components/auth/use-form";
import { Detail } from "@/components/consultations/request-overview";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Checkbox } from "@/components/ui/text-field";
import { getUser, updateUser, type AdminUser } from "@/lib/api/admin";
import { useApiData } from "@/lib/api/use-api-data";
import { formatJalaliDate } from "@/lib/format";
import { roleLabels, staffRoles, type StaffRole } from "@/lib/roles";
import { setSession, useSession } from "@/lib/session";
import { Panel, PanelStatus } from "./admin-panel";

const roleHints: Record<StaffRole, string> = {
  consultant: "بررسی، پذیرش یا رد درخواست‌ها و تعیین هزینه.",
  admin: "مدیریت کاربران و محتوای سایت، و دیدن یا لغو درخواست‌ها.",
};

export function UserDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const load = useCallback(() => getUser(id), [id]);
  const { data: user, error, setData } = useApiData(load);
  const session = useSession();

  if (!user) return <PanelStatus error={error} />;

  const isSelf = session.status === "signed_in" && session.user.email === user.email;

  async function save(changes: Parameters<typeof updateUser>[1]) {
    if (!user) return;
    const updated = await updateUser(user.id, changes);
    setData(updated);
    // The backend ends the sessions of an account whose rights change.
    if (isSelf) setSession({ status: "anonymous" });
  }

  return (
    <div className="grid gap-6">
      <Panel>
        <h1 className="mb-6 text-2xl font-bold break-words text-navy-950">
          <bdi>{user.full_name}</bdi>
        </h1>
        <dl className="grid gap-5 sm:grid-cols-2">
          <Detail label="ایمیل">
            <bdi>{user.email}</bdi>
          </Detail>
          <Detail label="موبایل">
            <bdi>{user.mobile}</bdi>
          </Detail>
          <Detail label="تاریخ عضویت">
            {formatJalaliDate(user.date_joined)}
          </Detail>
          <Detail label="وضعیت حساب">
            {user.is_active ? "فعال" : "غیرفعال"}
          </Detail>
        </dl>
      </Panel>

      <Panel>
        <h2 className="mb-4 text-lg font-bold text-navy-950">نقش‌ها</h2>
        <RolesForm user={user} isSelf={isSelf} onSave={save} />
      </Panel>

      <Panel>
        <h2 className="mb-4 text-lg font-bold text-navy-950">دسترسی به حساب</h2>
        <ConfirmAction
          key={String(user.is_active)}
          label={user.is_active ? "غیرفعال کردن حساب" : "فعال کردن حساب"}
          question={
            user.is_active ? "این حساب غیرفعال شود؟" : "این حساب فعال شود؟"
          }
          hint={
            user.is_active
              ? "کاربر از همه دستگاه‌ها خارج می‌شود و تا فعال شدن دوباره نمی‌تواند وارد شود. درخواست‌های او پاک نمی‌شوند."
              : "کاربر دوباره می‌تواند با رمز خودش وارد شود."
          }
          confirmLabel={user.is_active ? "بله، غیرفعال شود" : "بله، فعال شود"}
          onConfirm={() => save({ is_active: !user.is_active })}
        />
      </Panel>
    </div>
  );
}

function RolesForm({
  user,
  isSelf,
  onSave,
}: {
  user: AdminUser;
  isSelf: boolean;
  onSave: (changes: { roles: AdminUser["roles"] }) => Promise<void>;
}) {
  const [isSaved, setIsSaved] = useState(false);
  const { formRef, handleSubmit, isPending, message } = useForm(
    () => {
      setIsSaved(false);
      return {};
    },
    async (form) => {
      const roles = staffRoles.filter((role) => form.has(role));
      await onSave({ roles: ["user", ...roles] });
      setIsSaved(true);
    },
  );

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="grid justify-items-start gap-5"
    >
      {staffRoles.map((role) => (
        <Checkbox
          key={role}
          name={role}
          label={roleLabels[role]}
          hint={roleHints[role]}
          defaultChecked={user.roles.includes(role)}
        />
      ))}
      <p className="text-sm text-muted">
        {isSelf
          ? "این حساب خود شماست. پس از تغییر نقش باید دوباره وارد شوید."
          : "پس از تغییر نقش، کاربر باید دوباره وارد حسابش شود."}
      </p>
      <FormFeedback isPending={isPending} message={message}>
        ذخیره نقش‌ها
      </FormFeedback>
      <p role="status" className="font-medium text-navy-900 empty:hidden">
        {isSaved && "نقش‌ها ذخیره شد."}
      </p>
    </form>
  );
}
