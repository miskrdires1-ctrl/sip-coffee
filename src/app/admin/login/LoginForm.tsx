"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2, Lock, Mail } from "lucide-react";
import { loginAction, type LoginState } from "./actions";

const initial: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="login-email" className="label">Email address</label>
        <div className="relative">
          <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={state.email ?? ""}
            placeholder="you@sipcoffee.et"
            className="input pl-10"
          />
        </div>
      </div>
      <div>
        <label htmlFor="login-password" className="label">Password</label>
        <div className="relative">
          <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="input pl-10"
          />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-full">
        {pending && <Loader2 size={17} className="animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-xs text-ink-muted">
        Forgot your password? Ask a colleague with the Admin role to reset it under Staff.
      </p>
    </form>
  );
}
