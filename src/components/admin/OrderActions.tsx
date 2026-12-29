"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import type { FulfillmentType, OrderStatus, PaymentStatus } from "@prisma/client";
import { setOrderPayment, updateOrderPromise, updateOrderStatus } from "@/app/admin/(dash)/orders/actions";
import { ADDIS_TZ, fmtDateTime } from "@/lib/dates";
import { ORDER_STATUS_FLOW, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/status";
import { cn } from "@/lib/utils";

type Step = { to: OrderStatus; label: string; primary?: boolean; danger?: boolean };

export type OrderChecklistEvent = { status: OrderStatus; at: string; note: string | null; userName: string | null };

function nextSteps(status: OrderStatus, fulfillment: FulfillmentType): Step[] {
  switch (status) {
    case "PENDING":
      return [
        { to: "CONFIRMED", label: "Confirm order", primary: true },
        { to: "CANCELLED", label: "Cancel order", danger: true },
      ];
    case "CONFIRMED":
      return [
        { to: "PREPARING", label: "Start preparing", primary: true },
        { to: "CANCELLED", label: "Cancel order", danger: true },
      ];
    case "PREPARING":
      return [
        { to: "READY", label: "Mark as ready", primary: true },
        { to: "CANCELLED", label: "Cancel order", danger: true },
      ];
    case "READY":
      return fulfillment === "DELIVERY"
        ? [
            { to: "OUT_FOR_DELIVERY", label: "Send out for delivery", primary: true },
            { to: "COMPLETED", label: "Mark completed" },
            { to: "CANCELLED", label: "Cancel order", danger: true },
          ]
        : [
            { to: "COMPLETED", label: "Mark as picked up", primary: true },
            { to: "CANCELLED", label: "Cancel order", danger: true },
          ];
    case "OUT_FOR_DELIVERY":
      return [{ to: "COMPLETED", label: "Mark as delivered", primary: true }];
    default:
      return [];
  }
}

function stepTitle(s: OrderStatus, fulfillment: FulfillmentType): string {
  if (s === "COMPLETED") return fulfillment === "PICKUP" ? "Completed — picked up" : "Completed — delivered";
  return ORDER_STATUS_LABELS[s][0];
}

/** Promise time is edited in shop time (Africa/Addis_Ababa) so it renders identically everywhere. */
function toAddisInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ADDIS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const hh = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hh}:${get("minute")}`;
}

function fromAddisInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00+03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function OrderActions({
  orderId,
  status,
  fulfillment,
  paymentStatus,
  promisedAt,
  history,
}: {
  orderId: string;
  status: OrderStatus;
  fulfillment: FulfillmentType;
  paymentStatus: PaymentStatus;
  promisedAt: string | null;
  history: OrderChecklistEvent[];
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [promiseInput, setPromiseInput] = useState(() => toAddisInput(promisedAt));
  const [promiseMsg, setPromiseMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const steps = nextSteps(status, fulfillment);
  const forward = steps.filter((s) => !s.danger);
  const cancel = steps.find((s) => s.danger);

  function move(to: OrderStatus, label: string) {
    setError(null);
    setDone(null);
    setBusy(to);
    startTransition(async () => {
      const res = await updateOrderStatus({ orderId, status: to, note });
      setBusy(null);
      if (res.ok) {
        setNote("");
        setDone(label + ". The customer's tracking page updates automatically.");
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function togglePayment(paid: boolean) {
    setError(null);
    setDone(null);
    setBusy("pay");
    startTransition(async () => {
      const res = await setOrderPayment({ orderId, paid });
      setBusy(null);
      if (res.ok) {
        setDone(paid ? "Payment recorded." : "Payment marked as unpaid.");
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function savePromise() {
    setPromiseMsg(null);
    const iso = fromAddisInput(promiseInput);
    if (!iso) {
      setPromiseMsg({ ok: false, text: "Pick a valid date and time." });
      return;
    }
    setBusy("promise");
    startTransition(async () => {
      const res = await updateOrderPromise({ orderId, promisedAt: iso });
      setBusy(null);
      if (res.ok) {
        setPromiseMsg({ ok: true, text: "Promised time updated. The customer sees it on the tracking page." });
        router.refresh();
      } else {
        setPromiseMsg({ ok: false, text: res.error });
      }
    });
  }

  const closed = status === "COMPLETED" || status === "CANCELLED";
  const cancelled = status === "CANCELLED";
  const completed = status === "COMPLETED";
  const canRecordPayment = status !== "CANCELLED" && paymentStatus !== "REFUNDED";

  const checklistSteps = ORDER_STATUS_FLOW.filter((s) => !(fulfillment === "PICKUP" && s === "OUT_FOR_DELIVERY"));
  const currentIdx = checklistSteps.indexOf(status);
  const eventFor = (s: OrderStatus) => history.find((h) => h.status === s) ?? null;
  const cancelledEvent = cancelled ? [...history].reverse().find((h) => h.status === "CANCELLED") ?? null : null;
  const isDone = (s: OrderStatus, idx: number) => {
    if (completed) return idx <= currentIdx;
    if (cancelled) return !!eventFor(s);
    return idx < currentIdx;
  };
  const isCurrent = (s: OrderStatus, idx: number) => !completed && !cancelled && idx === currentIdx;
  const paid = paymentStatus === "PAID";
  const doneCount = checklistSteps.filter((s, i) => isDone(s, i)).length + (paid ? 1 : 0);
  const totalCount = checklistSteps.length + 1;

  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-forest-950">Order checklist</h2>
        <span className="text-xs font-semibold text-ink-muted" data-testid="checklist-progress">
          {doneCount} / {totalCount} done
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream-200">
        <div
          className="h-full rounded-full bg-forest-700 transition-all duration-500"
          style={{ width: `${Math.round((doneCount / totalCount) * 100)}%` }}
        />
      </div>

      <ol className="mt-4 space-y-0" data-testid="order-checklist">
        {checklistSteps.map((s, idx) => {
          const ev = eventFor(s);
          const rowDone = isDone(s, idx);
          const rowCurrent = isCurrent(s, idx);
          return (
            <li key={s} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                    rowDone && "border-forest-700 bg-forest-700 text-white",
                    rowCurrent && "border-gold-500 bg-gold-100",
                    !rowDone && !rowCurrent && "border-line bg-white",
                  )}
                >
                  {rowDone ? (
                    <Check size={14} strokeWidth={3} />
                  ) : rowCurrent ? (
                    <span className="h-2 w-2 animate-pulse rounded-full bg-gold-600" />
                  ) : null}
                </span>
                {idx < checklistSteps.length - 1 && (
                  <span className={cn("w-0.5 flex-1 min-h-4", rowDone ? "bg-forest-700" : "bg-line")} />
                )}
              </div>
              <div className="min-w-0 pb-3.5">
                <p
                  className={cn(
                    "text-sm font-semibold leading-6",
                    rowDone || rowCurrent ? "text-forest-950" : "text-ink-muted",
                  )}
                >
                  {stepTitle(s, fulfillment)}
                  {rowCurrent && <span className="ml-1.5 text-xs font-medium text-gold-700">— in progress</span>}
                </p>
                {ev && (
                  <p className="-mt-0.5 text-xs text-ink-muted">
                    {fmtDateTime(ev.at)}
                    {ev.userName ? ` · ${ev.userName}` : ""}
                  </p>
                )}
                {ev?.note && s !== "PENDING" && <p className="mt-0.5 text-xs text-ink-soft">{ev.note}</p>}
              </div>
            </li>
          );
        })}

        {/* Payment step */}
        <li className="flex gap-3">
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2",
              paid && "border-forest-700 bg-forest-700 text-white",
              paymentStatus === "REFUNDED" && "border-stone-300 bg-stone-100 text-stone-500",
              !paid && paymentStatus !== "REFUNDED" && "border-line bg-white",
            )}
          >
            {paid ? <Check size={14} strokeWidth={3} /> : null}
          </span>
          <div className="min-w-0">
            <p className={cn("text-sm font-semibold leading-6", paid ? "text-forest-950" : "text-ink-muted")}>
              Payment collected
              {paymentStatus === "REFUNDED" && <span className="ml-1.5 text-xs font-medium text-stone-500">— refunded</span>}
            </p>
            <p className="-mt-0.5 text-xs text-ink-muted">
              {paid ? PAYMENT_STATUS_LABELS.PAID[0] : paymentStatus === "REFUNDED" ? PAYMENT_STATUS_LABELS.REFUNDED[0] : "Cash on delivery — collect when handing over"}
            </p>
          </div>
        </li>
      </ol>

      {cancelled && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-900">
          <p className="font-semibold">
            Cancelled{cancelledEvent ? ` ${fmtDateTime(cancelledEvent.at)}` : ""}
            {cancelledEvent?.userName ? ` · ${cancelledEvent.userName}` : ""}
          </p>
          <p className="mt-0.5 text-rose-800">{cancelledEvent?.note || "No reason recorded."}</p>
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800" role="alert">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}
      {done && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800" role="status">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          {done}
        </div>
      )}

      {closed ? (
        <p className="mt-4 rounded-xl bg-cream-100 px-3.5 py-3 text-sm text-ink-soft">
          {completed
            ? "This order is completed. You can still record the cash payment below."
            : "This order is cancelled and can no longer be changed."}
        </p>
      ) : (
        <div className="mt-4 border-t border-line-soft pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Tick the next step</p>
          <div className="mt-2">
            <label className="label" htmlFor="order-note">
              Note for this update <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <input
              id="order-note"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder={cancel ? "e.g. Customer asked to add a cake — used as the cancellation reason too" : "e.g. Called the customer, rider assigned"}
            />
            <p className="hint">Shown to the customer on the tracking page timeline.</p>
          </div>

          <div className="mt-3 space-y-2">
            {forward.map((s) => (
              <button
                key={s.to}
                type="button"
                onClick={() => move(s.to, s.label)}
                disabled={pending}
                data-testid={`step-${s.to}`}
                className={cn("btn btn-md w-full", s.primary ? "btn-primary" : "btn-soft")}
              >
                {busy === s.to ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {s.label}
              </button>
            ))}
          </div>

          {cancel && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  if (!note.trim()) {
                    setError("Add a short reason in the note field above before cancelling the order.");
                    return;
                  }
                  move("CANCELLED", "Order cancelled");
                }}
                disabled={pending}
                data-testid="step-CANCELLED"
                className="btn btn-md w-full border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
              >
                {busy === "CANCELLED" ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                {cancel.label}
              </button>
              <p className="hint">The reason from the note field is stored with the cancellation and shown to the customer.</p>
            </div>
          )}
        </div>
      )}

      {!cancelled && (
        <div className="mt-5 border-t border-line-soft pt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <Clock size={13} />
            Promised time (shop time)
          </p>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="datetime-local"
              className="input py-1.5 text-sm"
              value={promiseInput}
              onChange={(e) => {
                setPromiseInput(e.target.value);
                setPromiseMsg(null);
              }}
              aria-label="Promised time"
            />
            <button type="button" onClick={savePromise} disabled={pending || promiseInput === toAddisInput(promisedAt)} className="btn btn-soft btn-sm shrink-0">
              {busy === "promise" ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Save
            </button>
          </div>
          {promiseMsg && (
            <p className={`mt-1.5 text-xs font-medium ${promiseMsg.ok ? "text-emerald-700" : "text-rose-700"}`} role={promiseMsg.ok ? "status" : "alert"}>
              {promiseMsg.text}
            </p>
          )}
          {!promiseMsg && (
            <p className="hint">Shown to the customer as their estimated arrival / ready time. Update it if the kitchen is running late.</p>
          )}
        </div>
      )}

      <div className="mt-5 border-t border-line-soft pt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Cash on delivery</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={cn("badge border", paymentStatus === "PAID" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : paymentStatus === "REFUNDED" ? "border-stone-300 bg-stone-100 text-stone-600" : "border-amber-200 bg-amber-50 text-amber-800")}>
            {paymentStatus === "PAID" ? "Paid" : paymentStatus === "REFUNDED" ? "Refunded" : "Unpaid"}
          </span>
          {canRecordPayment && (
            <button
              type="button"
              onClick={() => togglePayment(paymentStatus !== "PAID")}
              disabled={pending}
              data-testid="toggle-payment"
              className={cn("btn btn-sm", paymentStatus === "PAID" ? "btn-soft" : "btn-gold")}
            >
              {busy === "pay" ? <Loader2 size={14} className="animate-spin" /> : null}
              {paymentStatus === "PAID" ? "Mark as unpaid" : "Mark as paid"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
