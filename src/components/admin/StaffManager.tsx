"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, KeyRound, Loader2, Plus, ShieldCheck, UserX, X } from "lucide-react";
import { createStaff, resetStaffPassword, setStaffActive, updateStaffRole } from "@/app/admin/(dash)/users/actions";
import { cn } from "@/lib/utils";

export type StaffUserRow = {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  isSelf: boolean;
};

export type RoleRow = {
  id: string;
  name: string;
  description: string;
  permissionLabels: string[];
  userCount: number;
};

export function StaffManager({ users, roles, currentUserId }: { users: StaffUserRow[]; roles: RoleRow[]; currentUserId: string }) {
  const router = useRouter();
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", roleId: roles[0]?.id ?? "" });
  const [createError, setCreateError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submitNew(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    if (form.name.trim().length < 2) return setCreateError("Enter the staff member's full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setCreateError("Enter a valid email address.");
    if (form.password.length < 8) return setCreateError("Password must be at least 8 characters.");
    if (!form.roleId) return setCreateError("Choose a role.");
    startTransition(async () => {
      const res = await createStaff(form);
      if (res.ok) {
        setForm({ name: "", email: "", password: "", roleId: form.roleId });
        setShowNew(false);
        router.refresh();
      } else setCreateError(res.error);
    });
  }

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setRowError(null);
    setResetMsg(null);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        after?.();
        router.refresh();
      } else setRowError(res.error ?? "Action failed.");
    });
  }

  function submitReset(userId: string) {
    if (newPassword.length < 8) {
      setRowError("New password must be at least 8 characters.");
      return;
    }
    run(
      () => resetStaffPassword({ userId, password: newPassword }),
      () => {
        setResetFor(null);
        setNewPassword("");
        setResetMsg("Password reset. Existing sessions for that account were signed out.");
      },
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setCreateError(null);
            setShowNew((s) => !s);
          }}
        >
          {showNew ? <X size={15} /> : <Plus size={15} />}
          {showNew ? "Close" : "Add staff member"}
        </button>
      </div>

      {showNew && (
        <form onSubmit={submitNew} className="card border-forest-200 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">New staff account</h2>
          {createError && (
            <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {createError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="st-name">
                Full name *
              </label>
              <input id="st-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="st-email">
                Email (used to sign in) *
              </label>
              <input id="st-email" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={120} autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="st-pass">
                Temporary password *
              </label>
              <input id="st-pass" className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} maxLength={200} autoComplete="new-password" />
              <p className="hint">At least 8 characters. Share it securely — they can be given a new one any time.</p>
            </div>
            <div>
              <label className="label" htmlFor="st-role">
                Role *
              </label>
              <select id="st-role" className="input" value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              Create account
            </button>
            <button type="button" className="btn btn-soft btn-md" onClick={() => setShowNew(false)} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {rowError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {rowError}
        </div>
      )}
      {resetMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800" role="status">
          <Check size={16} className="mt-0.5 shrink-0" />
          {resetMsg}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-cream-50 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-semibold sm:px-5">Staff member</th>
                <th className="px-3 py-3 font-semibold">Role</th>
                <th className="px-3 py-3 font-semibold">Status</th>
                <th className="px-3 py-3 font-semibold">Last sign-in</th>
                <th className="px-4 py-3 text-right font-semibold sm:px-5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {users.map((u) => (
                <FragmentRow key={u.id}>
                  <tr>
                    <td className="px-4 py-3 sm:px-5">
                      <p className="font-medium text-forest-950">
                        {u.name} {u.isSelf && <span className="ml-1 rounded-full bg-forest-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-forest-800">You</span>}
                      </p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <select
                        className="input w-40 py-1.5 text-sm"
                        value={u.roleId}
                        disabled={pending}
                        aria-label={`Role for ${u.name}`}
                        onChange={(e) => run(() => updateStaffRole({ userId: u.id, roleId: e.target.value }))}
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn("badge border", u.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-stone-300 bg-stone-100 text-stone-600")}>
                        {u.isActive ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-muted">{u.lastLoginAt ?? "Never"}</td>
                    <td className="px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          disabled={pending}
                          onClick={() => {
                            setResetFor(resetFor === u.id ? null : u.id);
                            setNewPassword("");
                            setRowError(null);
                            setResetMsg(null);
                          }}
                        >
                          <KeyRound size={13} />
                          Reset password
                        </button>
                        {!u.isSelf && (
                          <button
                            type="button"
                            className={cn("btn btn-sm", u.isActive ? "btn-ghost text-rose-700" : "btn-soft")}
                            disabled={pending}
                            onClick={() => run(() => setStaffActive({ userId: u.id, active: !u.isActive }))}
                          >
                            {u.isActive ? (
                              <>
                                <UserX size={13} />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <ShieldCheck size={13} />
                                Reactivate
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {resetFor === u.id && (
                    <tr className="bg-cream-50/70">
                      <td colSpan={5} className="px-4 py-3 sm:px-5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                          <div className="flex-1">
                            <label className="label mb-1 text-xs" htmlFor={`rst-${u.id}`}>
                              New password for {u.name}
                            </label>
                            <input
                              id={`rst-${u.id}`}
                              className="input py-1.5 text-sm"
                              type="password"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="At least 8 characters"
                              maxLength={200}
                              autoComplete="new-password"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => setResetFor(null)} disabled={pending}>
                              Cancel
                            </button>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => submitReset(u.id)} disabled={pending}>
                              {pending ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                              Set new password
                            </button>
                          </div>
                        </div>
                        <p className="hint mt-1.5">All active sessions for this account will be signed out{u.isSelf ? " (except your current session)" : ""}.</p>
                      </td>
                    </tr>
                  )}
                </FragmentRow>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-ink-muted">Signed in as staff ID {currentUserId.slice(0, 8)}… — changes are recorded in the audit log.</p>

      <section className="card p-5">
        <h2 className="font-display text-lg font-semibold text-forest-950">Roles &amp; permissions</h2>
        <p className="mt-0.5 text-sm text-ink-muted">Roles are defined by the system. Assign one to each staff member above.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => (
            <li key={r.id} className="rounded-xl border border-line bg-cream-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-forest-950">{r.name}</p>
                <span className="text-xs text-ink-muted">
                  {r.userCount} user{r.userCount === 1 ? "" : "s"}
                </span>
              </div>
              {r.description && <p className="mt-0.5 text-xs text-ink-muted">{r.description}</p>}
              <div className="mt-2.5 flex flex-wrap gap-1">
                {r.permissionLabels.length === 0 ? (
                  <span className="text-xs text-ink-muted">No permissions</span>
                ) : (
                  r.permissionLabels.map((p) => (
                    <span key={p} className="rounded-full border border-forest-200 bg-forest-50 px-2 py-0.5 text-[11px] font-medium text-forest-800">
                      {p}
                    </span>
                  ))
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
