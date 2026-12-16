import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";

/* ───────────── Button ───────────── */
type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background,box-shadow,transform,color,border-color] duration-200 select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]";
const variants: Record<Variant, string> = {
  primary: "bg-accent-gradient text-white shadow-[var(--shadow-glow)] hover:brightness-110",
  secondary: "border border-line-strong bg-white/[0.03] text-fg hover:bg-white/[0.07] hover:border-subtle",
  ghost: "text-muted hover:text-fg hover:bg-white/[0.05]",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[15px]",
  lg: "h-13 px-7 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return clsx(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* ───────────── Layout ───────────── */
export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={clsx("container-page", className)} {...props} />;
}

export function Section({ className, ...props }: ComponentProps<"section">) {
  return <section className={clsx("py-16 md:py-24", className)} {...props} />;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={clsx("mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-violet-soft", className)}>
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "left",
  action,
  as: As = "h2",
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
  action?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div
      className={clsx(
        "mb-10 flex flex-col gap-4 md:mb-14",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
      )}
    >
      <div className={clsx(align === "center" && "max-w-2xl")}>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <As className={clsx("font-semibold text-fg", As === "h1" ? "text-4xl md:text-6xl" : "text-3xl md:text-5xl")}>
          {title}
        </As>
        {subtitle && <p className="mt-4 max-w-2xl text-base text-muted md:text-lg">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow }: { title: string; subtitle?: string; eyebrow?: string }) {
  return (
    <div className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-violet/15 blur-3xl" />
      <Container className="relative pt-32 pb-12 md:pt-40 md:pb-16">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="text-4xl font-semibold md:text-6xl">{title}</h1>
        {subtitle && <p className="mt-5 max-w-2xl text-lg text-muted">{subtitle}</p>}
      </Container>
    </div>
  );
}

/* ───────────── Badge ───────────── */
export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "warning"; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tone === "neutral" && "border-line-strong text-muted",
        tone === "accent" && "border-violet/40 bg-violet/10 text-violet-soft",
        tone === "warning" && "border-warning/30 bg-warning/10 text-warning",
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ───────────── Empty state ───────────── */
export function EmptyState({ icon, text, children }: { icon?: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-4 border-dashed px-6 py-14 text-center">
      {icon && <div className="text-subtle">{icon}</div>}
      <p className="max-w-md text-muted">{text}</p>
      {children}
    </div>
  );
}
