"use client";

import { useState } from "react";

const BARS = 220;
/** Loudness of each sung phrase before processing: some lines are lost, others jump out. */
const RAW = [0.28, 0.98, 0.42, 0.74, 0.22, 0.88];

/** A drawn vocal take. The same phrases twice: uneven with noise in the pauses, then even and clean. */
function wave(processed: boolean) {
  let d = "";
  for (let i = 0; i < BARS; i++) {
    const p = (i / BARS) * RAW.length;
    const phrase = Math.floor(p);
    const t = p - phrase;
    const sung = t < 0.84 ? Math.sin((t / 0.84) * Math.PI) ** 0.45 : 0;
    const syllable = 0.62 + 0.38 * Math.abs(Math.sin(i * 0.61 + phrase) * Math.cos(i * 0.23));
    const level = processed ? 0.8 : RAW[phrase];
    const noise = processed ? 0.008 : 0.05 + 0.03 * Math.abs(Math.sin(i * 2.3));
    const h = Math.max(noise, sung * syllable * level) * 48;
    d += `M${i + 0.5} ${(50 - h).toFixed(1)}V${(50 + h).toFixed(1)}`;
  }
  return d;
}
const before = wave(false);
const after = wave(true);

function Wave({ d, className }: { d: string; className: string }) {
  return (
    <svg viewBox={`0 0 ${BARS} 100`} preserveAspectRatio="none" className={`absolute inset-0 size-full ${className}`} aria-hidden>
      <path d={d} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" className="[stroke-width:0.8] sm:[stroke-width:1.8] lg:[stroke-width:2.5] xl:[stroke-width:3.5]" />
    </svg>
  );
}

export function VocalShape({ labels }: { labels: { title: string; text: string; note: string; before: string; after: string; slider: string } }) {
  const [x, setX] = useState(50);
  return (
    <section className="inverse py-9 md:py-11">
      <div className="container-page">
        <div className="grid gap-3 lg:grid-cols-12 lg:items-center lg:gap-8">
          <h2 className="text-[1.75rem] md:text-4xl lg:col-span-7">{labels.title}</h2>
          <p className="max-w-lg text-base text-muted lg:col-span-5">{labels.text}</p>
        </div>
        <div className="relative mt-6 h-24 md:mt-7 md:h-36">
          <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }}>
            <Wave d={before} className="text-canvas/50" />
          </div>
          <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${x}%)` }}>
            <Wave d={after} className="text-accent-soft" />
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={x}
            onChange={(e) => setX(Number(e.target.value))}
            aria-label={labels.slider}
            aria-valuetext={`${labels.before} ${x}%, ${labels.after} ${100 - x}%`}
            className="peer absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
          />
          <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-canvas peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent-soft" style={{ left: `${x}%` }}>
            <span className="absolute top-1/2 left-1/2 flex h-10 w-6 -translate-1/2 items-center justify-center gap-1 rounded-full bg-canvas">
              <span className="h-4 w-0.5 bg-fg/50" />
              <span className="h-4 w-0.5 bg-fg/50" />
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3 text-base font-medium">
          <span aria-hidden>{labels.before}</span>
          <span className="text-center text-sm font-normal text-muted">{labels.note}</span>
          <span aria-hidden className="text-accent-soft">{labels.after}</span>
        </div>
      </div>
    </section>
  );
}
