"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, Loader2, Plus, Save, Trash2, UserPlus, XCircle } from "lucide-react";
import type { CateringFulfillment, CateringStatus, PaymentStatus } from "@prisma/client";
import {
  addStaffAssignment,
  advanceCateringStatus,
  removeStaffAssignment,
  saveQuotation,
  setStaffAssignmentStatus,
  updateCateringPayment,
} from "@/app/admin/(dash)/catering/actions";
import { cn } from "@/lib/utils";

type Step = { to: CateringStatus; label: string; primary?: boolean; danger?: boolean };

function nextSteps(status: CateringStatus, fulfilment: CateringFulfillment, customerApprovedAt: string | null): Step[] {
  switch (status) {
    case "REQUEST_RECEIVED":
      return [
        { to: "UNDER_REVIEW", label: "Start review", primary: true },
        { to: "REJECTED", label: "Reject request", danger: true },
      ];
    case "UNDER_REVIEW":
      return [{ to: "REJECTED", label: "Reject request", danger: true }];
    case "QUOTATION_PREPARED":
      return [
        { to: "AWAITING_CUSTOMER_APPROVAL", label: "Send quotation to customer", primary: true },
        { to: "REJECTED", label: "Reject request", danger: true },
      ];
    case "AWAITING_CUSTOMER_APPROVAL":
      return [
        ...(customerApprovedAt ? [{ to: "CONFIRMED" as CateringStatus, label: "Confirm booking", primary: true }] : []),
        { to: "REJECTED", label: "Reject request", danger: true },
      ];
    case "CONFIRMED":
      return [
        { to: "PREPARING", label: "Start preparing", primary: true },
        { to: "CANCELLED", label: "Cancel booking", danger: true },
      ];
    case "PREPARING":
      return fulfilment === "PICKUP"
        ? [
            { to: "COMPLETED", label: "Mark as collected / completed", primary: true },
            { to: "CANCELLED", label: "Cancel booking", danger: true },
          ]
        : [
            { to: "DISPATCHED", label: "Mark as dispatched", primary: true },
            { to: "CANCELLED", label: "Cancel booking", danger: true },
          ];
    case "DISPATCHED":
      return fulfilment === "EVENT_SETUP"
        ? [
            { to: "EVENT_SETUP", label: "Start event setup", primary: true },
            { to: "CANCELLED", label: "Cancel booking", danger: true },
          ]
        : [{ to: "COMPLETED", label: "Mark as completed", primary: true }];
    case "EVENT_SETUP":
      return [{ to: "COMPLETED", label: "Mark event as completed", primary: true }];
    default:
      return [];
  }
}

function Banner({ kind, children }: { kind: "error" | "ok"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm",
        kind === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800",
      )}
      role={kind === "error" ? "alert" : "status"}
    >
      {kind === "error" ? <AlertCircle size={16} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
      <div>{children}</div>
    </div>
  );
}

export function CateringStatusActions({
  requestId,
  status,
  fulfilment,
  customerApprovedAt,
  customerName,
  quoteValidUntil,
  quotedTotal,
}: {
  requestId: string;
  status: CateringStatus;
  fulfilment: CateringFulfillment;
  customerApprovedAt: string | null;
  customerName: string;
  quoteValidUntil: string | null;
  quotedTotal: number | null;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const steps = nextSteps(status, fulfilment, customerApprovedAt);
  const forward = steps.filter((s) => !s.danger);
  const close = steps.find((s) => s.danger);
  const closed = status === "COMPLETED" || status === "REJECTED" || status === "CANCELLED";
  const expired = quoteValidUntil ? new Date(quoteValidUntil).getTime() < Date.now() : false;

  function move(to: CateringStatus, label: string) {
    setError(null);
    setDone(null);
    setBusy(to);
    startTransition(async () => {
      const res = await advanceCateringStatus({ requestId, status: to, note });
      setBusy(null);
      if (res.ok) {
        setNote("");
        setDone(label + ".");
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div className="card p-5">
      <h2 className="font-display text-lg font-semibold text-forest-950">Booking workflow</h2>

      {closed ? (
        <p className="mt-3 rounded-xl bg-cream-100 px-3.5 py-3 text-sm text-ink-soft">
          This request is {status === "COMPLETED" ? "completed" : status === "REJECTED" ? "rejected" : "cancelled"} and can no longer be changed.
        </p>
      ) : (
        <>
          {status === "UNDER_REVIEW" && (
            <p className="mt-3 rounded-xl bg-sky-50 px-3.5 py-3 text-sm text-sky-900">
              Review the request and prepare the quotation below. Once saved, send it to the customer for approval.
            </p>
          )}
          {status === "QUOTATION_PREPARED" && quotedTotal != null && (
            <p className="mt-3 rounded-xl bg-cream-100 px-3.5 py-3 text-sm text-ink-soft">
              Quotation of <strong>{quotedTotal.toFixed(2)} ETB</strong> is ready. Send it so {customerName} can approve or decline it on the tracking page.
            </p>
          )}
          {status === "AWAITING_CUSTOMER_APPROVAL" && !customerApprovedAt && (
            <p className={cn("mt-3 rounded-xl px-3.5 py-3 text-sm", expired ? "bg-amber-50 text-amber-900" : "bg-violet-50 text-violet-900")}>
              {expired
                ? "The quotation has expired before the customer responded. Revise the quotation and set a new validity date, then send it again."
                : `Waiting for ${customerName} to approve or decline the quotation. You will get a notification as soon as they respond.`}
            </p>
          )}
          {status === "AWAITING_CUSTOMER_APPROVAL" && customerApprovedAt && (
            <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
              The customer approved the quotation. Confirm the booking to lock it in and start preparing.
            </p>
          )}

          <div className="mt-3 space-y-2">
            {error && <Banner kind="error">{error}</Banner>}
            {done && <Banner kind="ok">{done}</Banner>}
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="cat-note">
              Note for this update <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <input
              id="cat-note"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={400}
              placeholder={close ? "Reason (required to reject or cancel)" : "e.g. Chef assigned, menu confirmed with customer"}
            />
            <p className="hint">Shown to the customer on their catering tracking timeline.</p>
          </div>

          <div className="mt-4 space-y-2">
            {forward.map((s) => (
              <button
                key={s.to}
                type="button"
                onClick={() => move(s.to, s.label)}
                disabled={pending}
                className={cn("btn btn-md w-full", s.primary ? "btn-primary" : "btn-soft")}
              >
                {busy === s.to ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {s.label}
              </button>
            ))}
          </div>

          {close && (
            <div className="mt-3 border-t border-line-soft pt-3">
              <button
                type="button"
                onClick={() => {
                  if (note.trim().length < 2) {
                    setError(`Add a short reason in the note field above before choosing “${close.label}”.`);
                    return;
                  }
                  move(close.to, close.label);
                }}
                disabled={pending}
                className="btn btn-md w-full border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
              >
                {busy === close.to ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                {close.label}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────── Quotation ───────────────────────────

export type QuotationInitial = {
  subtotal: string;
  delivery: string;
  setup: string;
  discount: string;
  notes: string;
  validUntil: string;
};

export function QuotationForm({
  requestId,
  initial,
  editable,
  status,
  quotedTotal,
}: {
  requestId: string;
  initial: QuotationInitial;
  editable: boolean;
  status: CateringStatus;
  quotedTotal: number | null;
}) {
  const router = useRouter();
  const [f, setF] = useState<QuotationInitial>(initial);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const n = (s: string) => {
    const v = Number(s);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  };
  const liveTotal = Math.round((n(f.subtotal) + n(f.delivery) + n(f.setup) - n(f.discount)) * 100) / 100;
  const set = (key: keyof QuotationInitial, value: string) => setF((s) => ({ ...s, [key]: value }));

  if (!editable) {
    return (
      <div className="card p-5">
        <h2 className="mb-3 font-display text-lg font-semibold text-forest-950">Quotation</h2>
        {quotedTotal != null ? (
          <p className="text-sm text-ink-soft">
            Final quotation total: <strong className="text-forest-950">{quotedTotal.toFixed(2)} ETB</strong>. The booking is past the quotation stage, so the quotation can no longer be edited.
          </p>
        ) : (
          <p className="text-sm text-ink-soft">This request was closed before a quotation was prepared.</p>
        )}
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    if (f.subtotal.trim() === "" || Number.isNaN(Number(f.subtotal))) return setError("Enter the quotation subtotal.");
    if (n(f.discount) > n(f.subtotal) + n(f.delivery) + n(f.setup)) return setError("The discount cannot be larger than the subtotal plus fees.");
    startTransition(async () => {
      const res = await saveQuotation({
        requestId,
        quotedSubtotal: n(f.subtotal),
        quotedDeliveryFee: n(f.delivery),
        quotedSetupFee: n(f.setup),
        quotedDiscount: n(f.discount),
        quoteNotes: f.notes,
        quoteValidUntil: f.validUntil,
      });
      if (res.ok) {
        setOk("Quotation saved.");
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="card p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-forest-950">Quotation</h2>
        {status === "AWAITING_CUSTOMER_APPROVAL" && (
          <span className="badge bg-violet-100 text-violet-800">Saving returns it to “Quotation prepared”</span>
        )}
      </div>
      <p className="mb-4 text-sm text-ink-soft">
        Build the customer-facing quotation. The total is calculated automatically as subtotal + delivery + setup − discount, in ETB.
      </p>

      <div className="space-y-3">
        {error && <Banner kind="error">{error}</Banner>}
        {ok && <Banner kind="ok">{ok}</Banner>}
      </div>

      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="q-sub">Subtotal (food &amp; drinks) *</label>
          <input id="q-sub" className="input" type="number" min="0" step="0.01" value={f.subtotal} onChange={(e) => set("subtotal", e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="q-del">Delivery fee</label>
          <input id="q-del" className="input" type="number" min="0" step="0.01" value={f.delivery} onChange={(e) => set("delivery", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="q-setup">Setup / service fee</label>
          <input id="q-setup" className="input" type="number" min="0" step="0.01" value={f.setup} onChange={(e) => set("setup", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="q-disc">Discount</label>
          <input id="q-disc" className="input" type="number" min="0" step="0.01" value={f.discount} onChange={(e) => set("discount", e.target.value)} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-forest-900 px-4 py-3 text-cream-50">
        <span className="text-sm font-medium text-cream-100/80">Quotation total</span>
        <span className="font-display text-2xl font-semibold">{liveTotal.toFixed(2)} ETB</span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[220px_1fr]">
        <div>
          <label className="label" htmlFor="q-valid">Valid until</label>
          <input id="q-valid" className="input" type="date" value={f.validUntil} onChange={(e) => set("validUntil", e.target.value)} />
          <p className="hint">Customer can approve until the end of this day. Leave empty for no expiry.</p>
        </div>
        <div>
          <label className="label" htmlFor="q-notes">Notes for the customer</label>
          <textarea
            id="q-notes"
            className="input min-h-20"
            value={f.notes}
            onChange={(e) => set("notes", e.target.value)}
            maxLength={1200}
            placeholder="What is included, payment terms, delivery window…"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save quotation
        </button>
        {status === "QUOTATION_PREPARED" && (
          <p className="text-xs text-ink-muted">Next step: send the quotation to the customer from the workflow panel.</p>
        )}
      </div>
    </form>
  );
}

// ─────────────────────────── Payment ───────────────────────────

export function CateringPayment({
  requestId,
  paymentStatus,
  finalAmount,
  quotedTotal,
  paidAt,
}: {
  requestId: string;
  paymentStatus: PaymentStatus;
  finalAmount: number | null;
  quotedTotal: number | null;
  paidAt: string | null;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(String(finalAmount ?? quotedTotal ?? ""));
  const [status, setStatus] = useState<PaymentStatus>(paymentStatus);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    const value = amount.trim() === "" ? null : Number(amount);
    if (value !== null && (Number.isNaN(value) || value < 0)) return setError("Enter a valid final amount (0 or more).");
    if (status === "PAID" && (value === null || value === 0)) return setError("Set the final amount before marking as paid.");
    startTransition(async () => {
      const res = await updateCateringPayment({ requestId, paymentStatus: status, finalAmount: value });
      if (res.ok) {
        setOk("Payment details saved.");
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="card p-5">
      <h2 className="font-display text-lg font-semibold text-forest-950">Payment</h2>
      <p className="mt-1 mb-3 text-sm text-ink-soft">Track the final agreed amount and whether the customer has paid.</p>
      <div className="space-y-2">
        {error && <Banner kind="error">{error}</Banner>}
        {ok && <Banner kind="ok">{ok}</Banner>}
      </div>
      <div className="mt-3 space-y-3">
        <div>
          <label className="label" htmlFor="pay-amount">Final amount (ETB)</label>
          <input id="pay-amount" className="input" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Defaults to the quotation total" />
        </div>
        <div>
          <label className="label" htmlFor="pay-status">Payment status</label>
          <select id="pay-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as PaymentStatus)}>
            <option value="UNPAID">Unpaid</option>
            <option value="PAID">Paid</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>
        {paidAt && (
          <p className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Clock size={13} />
            Paid on {new Date(paidAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-md w-full" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save payment
        </button>
      </div>
    </form>
  );
}

// ─────────────────────────── Staff assignments ───────────────────────────

export type Assignment = {
  id: string;
  staffName: string;
  role: string | null;
  notes: string | null;
  status: string;
  userId: string | null;
  userName: string | null;
};

type StaffOption = { id: string; name: string; roleName: string };

export function StaffAssignments({
  requestId,
  assignments,
  users,
}: {
  requestId: string;
  assignments: Assignment[];
  users: StaffOption[];
}) {
  const router = useRouter();
  const [staffName, setStaffName] = useState("");
  const [role, setRole] = useState("");
  const [notes, setNotes] = useState("");
  const [userId, setUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (staffName.trim().length < 2) return setError("Enter the staff member's name.");
    startTransition(async () => {
      const res = await addStaffAssignment({ requestId, staffName, role, notes, userId: userId || null });
      if (res.ok) {
        setStaffName("");
        setRole("");
        setNotes("");
        setUserId("");
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function remove(id: string) {
    setError(null);
    setBusyId(id);
    startTransition(async () => {
      const res = await removeStaffAssignment({ id, requestId });
      setBusyId(null);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  function toggle(a: Assignment) {
    setError(null);
    setBusyId(a.id);
    startTransition(async () => {
      const res = await setStaffAssignmentStatus({ id: a.id, requestId, status: a.status === "COMPLETED" ? "ASSIGNED" : "COMPLETED" });
      setBusyId(null);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="card p-5">
      <h2 className="mb-1 font-display text-lg font-semibold text-forest-950">Staff &amp; crew</h2>
      <p className="mb-3 text-sm text-ink-soft">Who is working this event — kitchen crew, servers, drivers, setup team.</p>
      {error && <Banner kind="error">{error}</Banner>}

      {assignments.length > 0 && (
        <ul className="mb-4 mt-3 divide-y divide-line-soft rounded-xl border border-line">
          {assignments.map((a) => (
            <li key={a.id} className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-forest-950">
                  {a.staffName}
                  {a.role && <span className="font-normal text-ink-soft"> · {a.role}</span>}
                  {a.userName && <span className="ml-1.5 rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-semibold text-forest-700">account: {a.userName}</span>}
                </p>
                {a.notes && <p className="text-xs text-ink-muted">{a.notes}</p>}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggle(a)}
                  disabled={pending}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                    a.status === "COMPLETED" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sky-200 bg-sky-50 text-sky-800",
                  )}
                >
                  {busyId === a.id ? <Loader2 size={12} className="animate-spin" /> : null}
                  {a.status === "COMPLETED" ? "Done" : "Assigned"}
                </button>
                <button type="button" onClick={() => remove(a.id)} disabled={pending} className="btn btn-ghost btn-sm text-rose-700" aria-label={`Remove ${a.staffName}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="rounded-xl border border-dashed border-line bg-cream-50/60 p-3.5">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <UserPlus size={14} />
          Assign someone
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label text-xs" htmlFor="sa-name">Name *</label>
            <input id="sa-name" className="input py-2" value={staffName} onChange={(e) => setStaffName(e.target.value)} maxLength={80} placeholder="e.g. Hana Bekele" list="sa-names" />
            <datalist id="sa-names">
              {users.map((u) => (
                <option key={u.id} value={u.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label text-xs" htmlFor="sa-role">Role</label>
            <input id="sa-role" className="input py-2" value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} placeholder="e.g. Lead server, Driver, Chef" />
          </div>
          <div>
            <label className="label text-xs" htmlFor="sa-user">Linked staff account</label>
            <select
              id="sa-user"
              className="input py-2"
              value={userId}
              onChange={(e) => {
                const id = e.target.value;
                setUserId(id);
                const u = users.find((x) => x.id === id);
                if (u && !staffName.trim()) setStaffName(u.name);
              }}
            >
              <option value="">No account link</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.roleName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label text-xs" htmlFor="sa-notes">Notes</label>
            <input id="sa-notes" className="input py-2" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="Shift time, station…" />
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm mt-3" disabled={pending}>
          {pending && !busyId ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Add to crew
        </button>
      </form>
    </div>
  );
}
