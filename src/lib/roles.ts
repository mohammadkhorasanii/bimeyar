import type { AdminUser } from "./api/admin";

type Role = AdminUser["roles"][number];

/** The roles that an admin gives. Every account also has the role `user`. */
export const roleLabels: Record<Exclude<Role, "user">, string> = {
  consultant: "مشاور",
  admin: "مدیر",
};

export type StaffRole = keyof typeof roleLabels;
export const staffRoles = Object.keys(roleLabels) as StaffRole[];

export function getRoleNames(roles: Role[]): string[] {
  return staffRoles
    .filter((role) => roles.includes(role))
    .map((role) => roleLabels[role]);
}
