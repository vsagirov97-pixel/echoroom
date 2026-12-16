/** Text logo with a small waveform mark. Replaced by an uploaded logo once the owner sets one. */
export function Logo({ name }: { name: string }) {
  const bars = [6, 12, 18, 10, 14, 8];
  return (
    <span className="inline-flex items-center gap-2.5">
      <span aria-hidden className="flex h-7 items-center gap-[3px]">
        {bars.map((h, i) => (
          <span key={i} className="w-[3px] rounded-full bg-accent-gradient" style={{ height: h + 4 }} />
        ))}
      </span>
      <span className="font-display text-lg font-semibold tracking-tight text-fg">{name}</span>
    </span>
  );
}
