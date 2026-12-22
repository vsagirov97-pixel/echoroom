"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";

/** Shared body of the error pages: what happened, retry, a way out. */
export function ErrorScreen({ error, retry, title, text, retryLabel, home, homeLabel }: { error: unknown; retry: () => void; title: string; text: string; retryLabel: string; home: string; homeLabel: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-page flex min-h-[70vh] flex-col items-center justify-center py-24 text-center" role="alert">
      <h1 className="text-4xl md:text-6xl">{title}</h1>
      <p className="mt-4 max-w-md text-muted">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>{retryLabel}</Button>
        {/* A full page load on purpose: it also recovers from a broken client state. */}
        <a href={home} className="inline-flex h-11 items-center rounded-full border border-fg px-5 text-[15px] font-semibold hover:bg-fg hover:text-canvas">{homeLabel}</a>
      </div>
    </div>
  );
}
