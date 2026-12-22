"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { Pause, Play, Music2 } from "lucide-react";

export type PlayerLabels = {
  play: string;
  pause: string;
  seek: string;
  before: string;
  after: string;
  compare: string;
  error: string;
};

export type TrackPlayerProps = {
  title: string;
  artist?: string;
  category?: string;
  coverUrl?: string;
  /** Final ("after") version. */
  src: string;
  /** Optional "before" version for A/B comparison. */
  compareSrc?: string;
  labels: PlayerLabels;
  onFirstPlay?: () => void;
};

function fmt(sec: number) {
  if (!Number.isFinite(sec)) return "–:––";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Accessible audio player. Only one player on the page plays at a time (see SinglePlayback).
 * With `compareSrc`, the Before/After switch keeps the playback position.
 */
export function TrackPlayer({ title, artist, category, coverUrl, src, compareSrc, labels, onFirstPlay }: TrackPlayerProps) {
  const pairId = useId();
  const after = useRef<HTMLAudioElement>(null);
  const before = useRef<HTMLAudioElement>(null);
  const [version, setVersion] = useState<"after" | "before">("after");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  // NaN until the browser knows it: files load only when played.
  const [duration, setDuration] = useState(NaN);
  const [failed, setFailed] = useState(false);
  const firstPlay = useRef(true);

  const active = () => (version === "after" ? after.current : before.current);

  useEffect(() => {
    const el = version === "after" ? after.current : before.current;
    if (!el) return;
    const onTime = () => setTime(el.currentTime);
    const onMeta = () => setDuration(el.duration);
    const onPlay = () => {
      setPlaying(true);
      if (firstPlay.current) {
        firstPlay.current = false;
        onFirstPlay?.();
      }
    };
    const onPause = () => setPlaying(false);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("durationchange", onMeta);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onPause);
    if (el.readyState >= 1) setDuration(el.duration);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("durationchange", onMeta);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onPause);
    };
  }, [version, onFirstPlay]);

  const start = (el: HTMLAudioElement) => {
    setFailed(false);
    if (el.error) el.load(); // a new attempt after a network or file error
    el.play().catch((e: unknown) => {
      // AbortError = paused or switched before the sound started; anything else is a real failure.
      if (!(e instanceof DOMException && e.name === "AbortError")) setFailed(true);
    });
  };

  const toggle = () => {
    const el = active();
    if (!el) return;
    if (el.paused) start(el);
    else el.pause();
  };

  const seek = (value: number) => {
    const el = active();
    if (!el) return;
    el.currentTime = value;
    setTime(value);
  };

  const switchTo = (next: "after" | "before") => {
    if (next === version) return;
    const from = active();
    const to = next === "after" ? after.current : before.current;
    if (!from || !to) return;
    const wasPlaying = !from.paused;
    const pos = from.currentTime;
    to.currentTime = Math.min(pos, Number.isFinite(to.duration) ? to.duration : pos);
    from.pause();
    setVersion(next);
    if (wasPlaying) start(to);
  };

  const progress = duration ? (time / duration) * 100 : 0;

  return (
    <div className={clsx("card group flex flex-col gap-4 p-4 transition-shadow sm:p-5", playing && "border-accent/60")}>
      <div className="flex items-center gap-4">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-surface sm:size-20">
          {coverUrl ? (
            <Image src={coverUrl} alt="" fill sizes="80px" className="object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center photo-placeholder">
              <Music2 className="size-7 text-canvas/80" aria-hidden />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {category && <p className="mb-1 text-xs font-medium uppercase tracking-wider text-accent-ink">{category}</p>}
          <h3 className="truncate text-lg sm:text-xl">{title}</h3>
          {artist && <p className="truncate text-sm text-muted">{artist}</p>}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={`${playing ? labels.pause : labels.play}: ${title}`}
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-transform hover:scale-105 active:scale-95"
        >
          {playing ? <Pause className="size-5" fill="currentColor" /> : <Play className="size-5 translate-x-px" fill="currentColor" />}
        </button>
      </div>

      <div className="flex items-center gap-3">
        <span className="w-10 text-right text-xs tabular-nums text-muted">{fmt(time)}</span>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={`${labels.seek}: ${title}`}
          aria-valuetext={`${fmt(time)} / ${fmt(duration)}`}
          className="range flex-1"
          style={{ "--progress": `${progress}%` } as React.CSSProperties}
        />
        <span className="w-10 text-xs tabular-nums text-muted">{fmt(duration)}</span>
      </div>

      {failed && <p role="alert" className="text-sm text-danger">{labels.error}</p>}

      {compareSrc && (
        <div role="radiogroup" aria-label={labels.compare} className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1">
          {(["before", "after"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={version === v}
              onClick={() => switchTo(v)}
              className={clsx(
                "rounded-full py-1.5 text-sm font-medium transition-colors",
                version === v ? "bg-fg text-canvas" : "text-muted hover:text-fg",
              )}
            >
              {v === "before" ? labels.before : labels.after}
            </button>
          ))}
        </div>
      )}

      <audio ref={after} src={src} preload="none" data-ab-pair={pairId} />
      {compareSrc && <audio ref={before} src={compareSrc} preload="none" data-ab-pair={pairId} />}
    </div>
  );
}
