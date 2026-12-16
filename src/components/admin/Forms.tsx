"use client";

import { useActionState } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import type { FormState } from "@/app/admin/actions";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** Form bound to a Server Action, with pending state and an inline result message. */
export function ActionForm({ action, children, className }: { action: Action; children: React.ReactNode; className?: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={clsx(className, pending && "pointer-events-none opacity-70")} aria-busy={pending}>
      {children}
      {pending && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Сохраняем…
        </p>
      )}
      {state?.error && (
        <p role="alert" className="mt-3 rounded-md border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {state.error}
        </p>
      )}
      {state?.ok && !pending && (
        <p role="status" className="mt-3 text-sm text-success">
          {state.ok}
        </p>
      )}
    </form>
  );
}

export const inputCls =
  "w-full rounded-md border border-line bg-elevated px-3 py-2.5 text-[15px] text-fg placeholder:text-subtle focus:border-accent focus:outline-none";
