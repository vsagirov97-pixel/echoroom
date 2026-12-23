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

/** Spacing between neighbouring blocks lives in one place: .section-block in globals.css. */
export function Section({ className, ...props }: ComponentProps<"section">) {
  return <section className={clsx("section-block", className)} {...props} />;
}

/** The one size of section titles, so no block looks louder than its neighbours. */
export const sectionTitle = "text-[2.5rem] max-[359px]:text-[2rem] text-balance md:text-5xl lg:text-6xl";

/**
 * One rule for every section: title and text on the left edge, buttons on the right edge of the content below.
 * `wide` is for two buttons: they move to the right only when there is room for them.
 */
export function SectionHeading({ title, subtitle, action, className = "mb-8 md:mb-12" }: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col items-start gap-6 md:flex-row md:justify-between md:gap-10", subtitle ? "md:items-end" : "md:items-center", className)}>
      <div>
        <h2 className={sectionTitle}>{nb(title)}</h2>
        {subtitle && <p className="mt-5 max-w-3xl text-base text-pretty text-muted md:text-lg">{nb(subtitle)}</p>}
      </div>
      {action && <div className="max-sm:w-full md:max-w-[62%] md:shrink-0">{action}</div>}
    </div>
  );
}

/** Call to action: the title takes one line on laptops; below it the text and the buttons share one level. */
export function CtaHeading({ title, text, actions, inCard, className }: {
  title: string;
  text: string;
  actions: ReactNode;
  /** A padded card has less room, so the title is a step smaller. */
  inCard?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <h2 className={inCard ? "text-[2rem] text-balance max-[359px]:text-[1.625rem] md:text-[2.75rem] xl:text-[3.25rem]" : sectionTitle}>{nb(title)}</h2>
      <div className="mt-5 flex flex-col items-start gap-7 lg:mt-7 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <p className="max-w-2xl text-lg text-pretty text-muted lg:text-xl">{nb(text)}</p>
        <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">{actions}</div>
      </div>
    </div>
  );
}

/** The one size of page titles on inner pages. */
export const pageTitle = "text-[2.5rem] sm:text-5xl md:text-6xl lg:text-7xl";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="border-b border-line">
      <Container className="flex flex-col gap-7 pt-28 pb-10 md:pt-32 md:pb-12 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <div>
          <h1 className={pageTitle}>{nb(title)}</h1>
          {subtitle && <p className="mt-5 max-w-3xl text-lg text-pretty text-muted">{nb(subtitle)}</p>}
        </div>
        {action}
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
