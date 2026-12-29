"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { saveCustomerNote } from "@/app/admin/(dash)/customers/actions";

export function CustomerNotes({ customerId, notes }: { customerId: string; notes: string }) {
  const router = useRouter();
  const [value, setValue] = useState(notes);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = value.trim() !== notes.trim();

  function save() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await saveCustomerNote({ customerId, notes: value });
      if (res.ok) {
        setSaved(true);
        router.refresh();
      } else setError(res.error);
    });
  }

  return (
    <div>
      <label className="label" htmlFor="customer-notes">
        Internal notes
      </label>
      <textarea
        id="customer-notes"
        className="input min-h-24"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setSaved(false);
        }}
        placeholder="Allergies, preferred delivery instructions, catering history…"
        maxLength={2000}
      />
      <p className="hint">Only visible to staff — never shown to the customer.</p>
      {error && (
        <p className="err mt-2 flex items-center gap-1.5">
          <AlertCircle size={14} /> {error}
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={pending || !dirty}>
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          Save note
        </button>
        {saved && !dirty && <span className="text-xs font-medium text-emerald-700">Saved</span>}
      </div>
    </div>
  );
}
