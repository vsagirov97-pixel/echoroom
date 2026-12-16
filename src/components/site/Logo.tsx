/** Wordmark: serif name with a terracotta full stop. Replaced by an uploaded logo once the owner sets one. */
export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={className ?? "font-display text-2xl leading-none tracking-tight"}>
      {name}
      <span className="text-accent">.</span>
    </span>
  );
}
