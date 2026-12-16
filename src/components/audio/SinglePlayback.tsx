"use client";

import { useEffect } from "react";

/**
 * Guarantees that only one <audio> element plays at a time across the whole page:
 * when any media element starts playing, every other one is paused.
 * Media `play` events don't bubble, so we listen in the capture phase.
 */
export function SinglePlayback() {
  useEffect(() => {
    const onPlay = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLMediaElement)) return;
      document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((el) => {
        if (el !== target && !el.paused) el.pause();
      });
    };
    document.addEventListener("play", onPlay, true);
    return () => document.removeEventListener("play", onPlay, true);
  }, []);
  return null;
}
