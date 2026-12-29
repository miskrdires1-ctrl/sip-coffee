import { requirePageAccess, PERMISSION_LABELS } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fmtDateTime } from "@/lib/dates";
import { PageHeader } from "@/components/admin/ui";
import { StaffManager, type RoleRow, type StaffUserRow } from "@/components/admin/StaffManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff accounts · Admin" };

export default async function AdminUsersPage() {
  const session = await requirePageAccess("users");

  const [users, roles] = await Promise.all([
    prisma.user.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "asc" }], include: { role: { select: { id: true, name: true } } } }),
    prisma.role.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { users: true } } } }),
  ]);

  const userRows: StaffUserRow[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    roleId: u.roleId,
    roleName: u.role.name,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : null,
    createdAt: fmtDateTime(u.createdAt),
    isSelf: u.id === session.userId,
  }));

  const roleRows: RoleRow[] = roles.map((r) => {
    const wildcard = r.permissions.includes("*");
    const labels = wildcard
      ? ["Full access"]
      : r.permissions.map((p) => PERMISSION_LABELS[p] ?? p).sort((a, b) => a.localeCompare(b));
    return {
      id: r.id,
      name: r.name,
      description: r.description ?? "",
      permissionLabels: labels,
      userCount: r._count.users,
    };
  });

  return (
    <div>
      <PageHeader
        title="Staff accounts"
        subtitle="Create accounts for your team, assign roles and reset passwords. Deactivating an account signs the person out everywhere immediately."
      />
      <StaffManager users={userRows} roles={roleRows} currentUserId={session.userId} />
    </div>
  );
}
