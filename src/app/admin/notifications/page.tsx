import type { Metadata } from "next";
import { Panel } from "@/components/admin/admin-panel";
import { StaffOnly } from "@/components/admin/staff-only";
import { NotificationList } from "@/components/notifications/notification-list";

export const metadata: Metadata = { title: "اعلان‌ها" };

export default function AdminNotificationsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">اعلان‌ها</h1>
      <StaffOnly>
        <Panel>
          <NotificationList requestsPath="/admin/requests" />
        </Panel>
      </StaffOnly>
    </>
  );
}
