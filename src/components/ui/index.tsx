import { nb } from "@/lib/typography";
import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";

/* ───────────── Button ───────────── */
type Variant = "primary" | "secondary" | "ghost" | "light" | "outline-light";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2.5 rounded-full font-semibold whitespace-nowrap transition-[background,transform,color,border-color] duration-200 select-none disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]";
const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent-ink",
  secondary: "border border-fg text-fg hover:bg-fg hover:text-canvas",
  ghost: "text-muted hover:text-fg hover:bg-fg/5",
  light: "bg-canvas text-fg hover:bg-elevated",
  "outline-light": "border border-canvas/50 text-canvas hover:border-canvas hover:bg-canvas/10",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-14 px-7 text-[0.9375rem]",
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

export function SectionHeading({
  title,
  subtitle,
  align = "left",
  action,
  as: As = "h2",
}: {
  title: string;
  subtitle?: string;
  align?: "left" | "center";
  action?: ReactNode;
  as?: "h1" | "h2";
}) {
  // A title with only a button: one line, the button on the right edge of the content below.
  if (align === "left" && action && !subtitle) {
    return (
      <div className="mb-8 flex flex-col items-start gap-6 md:mb-10 md:flex-row md:items-center md:justify-between">
        <As className={clsx("text-fg", As === "h1" ? "text-5xl md:text-7xl" : "text-[2.5rem] text-balance md:text-6xl lg:text-7xl")}>{nb(title)}</As>
        <div className="shrink-0">{action}</div>
      </div>
    );
  }
  return (
    <div
      className={clsx(
        "mb-12 flex flex-col gap-6 md:mb-16",
        align === "center" ? "items-center text-center" : "lg:grid lg:grid-cols-12 lg:items-start lg:gap-8",
      )}
    >
      <div className={clsx(align === "center" ? "max-w-2xl" : subtitle ? "lg:col-span-7" : "lg:col-span-12")}>
        <As className={clsx("text-fg", As === "h1" ? "text-5xl md:text-7xl" : "text-[2.5rem] text-balance md:text-6xl lg:text-7xl")}>
          {nb(title)}
        </As>
      </div>
      {(subtitle || action) && (
        <div className={clsx("flex flex-col items-start gap-6", align === "left" && "lg:col-span-5", align === "left" && "lg:pt-2")}>
          {subtitle && <p className="max-w-lg text-base text-pretty text-muted md:text-lg">{nb(subtitle)}</p>}
          {action}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="border-b border-line">
      <Container className="pt-32 pb-14 md:pt-44 md:pb-20">
        <h1 className="max-w-5xl text-[2.5rem] sm:text-5xl md:text-7xl lg:text-8xl">{nb(title)}</h1>
        {subtitle && <p className="mt-8 max-w-2xl text-lg text-pretty text-muted">{nb(subtitle)}</p>}
      </Container>
    </div>
  );
}

/* ───────────── Badge ───────────── */
export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "warning"; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium",
        tone === "neutral" && "border border-line-strong text-muted",
        tone === "accent" && "bg-accent-tint text-accent-ink",
        tone === "warning" && "bg-accent-tint text-accent-ink",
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
