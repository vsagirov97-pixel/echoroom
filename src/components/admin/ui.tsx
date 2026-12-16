import clsx from "clsx";
import type { BookingStatus } from "@/generated/prisma/enums";
import { statusLabel, statusTone } from "./labels";

export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  return <span className={clsx("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", statusTone[status], className)}>{statusLabel[status]}</span>;
}

export function PageTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-4xl md:text-5xl">{children}</h1>
      {aside}
    </div>
  );
}

export function Panel({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-lg border border-line bg-elevated p-5", className)}>
      {title && <h2 className="mb-4 font-sans text-sm font-semibold uppercase tracking-wider text-subtle">{title}</h2>}
      {children}
    </section>
  );
}

export function Loading() {
  return <div className="h-64 animate-pulse rounded-lg bg-surface" aria-label="Загрузка" />;
}
