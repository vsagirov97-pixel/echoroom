"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/admin/actions";
import { inputCls } from "./Forms";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="mt-8 flex flex-col gap-4" aria-busy={pending}>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Email
        {/* key: re-mount with the returned email after React resets the form */}
        <input key={state?.email ?? ""} name="email" type="email" autoComplete="username" required defaultValue={state?.email} className={inputCls} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Пароль
        <input name="password" type="password" autoComplete="current-password" required className={inputCls} autoFocus={Boolean(state?.email)} />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="mt-2 h-12 rounded-full bg-fg font-semibold text-canvas hover:bg-ink disabled:opacity-60">
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
