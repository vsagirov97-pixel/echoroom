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
  md: "h-11 px-5 text-[15px]",
  lg: "h-14 px-7 text-[15px]",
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

export function Eyebrow({ children, index, className }: { children: ReactNode; index?: number; className?: string }) {
  return (
    <p className={clsx("kicker mb-5 flex items-center gap-3", !className?.includes("text-") && "text-accent-ink", className)}>
      {index != null && <span className="tabular-nums">({String(index).padStart(2, "0")})</span>}
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  index,
  title,
  subtitle,
  align = "left",
  action,
  as: As = "h2",
}: {
  eyebrow?: string;
  index?: number;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
  action?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div
      className={clsx(
        "mb-12 flex flex-col gap-6 md:mb-16",
        align === "center" ? "items-center text-center" : clsx("lg:grid lg:grid-cols-12 lg:gap-8", subtitle ? "lg:items-start" : "lg:items-end"),
      )}
    >
      <div className={clsx(align === "center" ? "max-w-2xl" : "lg:col-span-7")}>
        {eyebrow && <Eyebrow index={index}>{eyebrow}</Eyebrow>}
        <As className={clsx("text-fg", As === "h1" ? "text-5xl md:text-7xl" : "text-[2.5rem] text-balance md:text-6xl lg:text-7xl")}>
          {nb(title)}
        </As>
      </div>
      {(subtitle || action) && (
        <div className={clsx("flex flex-col items-start gap-6", align === "left" && "lg:col-span-5", align === "left" && (subtitle ? eyebrow && "lg:pt-10" : "lg:pb-3"))}>
          {subtitle && <p className="max-w-lg text-base text-pretty text-muted md:text-lg">{nb(subtitle)}</p>}
          {action}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow }: { title: string; subtitle?: string; eyebrow?: string }) {
  return (
    <div className="border-b border-line">
      <Container className="pt-32 pb-14 md:pt-44 md:pb-20">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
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
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em]",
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
