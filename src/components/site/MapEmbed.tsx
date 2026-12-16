"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui";

/**
 * OpenStreetMap embed, loaded only after an explicit click (no third-party requests before that).
 * Renders a neutral placeholder until the owner sets coordinates.
 */
export function MapEmbed({
  geo,
  title,
  consentText,
  showLabel,
  emptyText,
}: {
  geo: { lat: number; lng: number } | null;
  title: string;
  consentText: string;
  showLabel: string;
  emptyText: string;
}) {
  const [load, setLoad] = useState(false);

  if (!geo) {
    return (
      <div className="card flex size-full min-h-80 flex-col items-center justify-center gap-3 border-dashed p-8 text-center text-subtle">
        <MapPin className="size-8" aria-hidden />
        <p className="max-w-xs text-sm">{emptyText}</p>
      </div>
    );
  }

  const d = 0.006;
  const bbox = [geo.lng - d, geo.lat - d / 2, geo.lng + d, geo.lat + d / 2].join(",");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${geo.lat},${geo.lng}`;

  return load ? (
    <iframe title={title} src={src} loading="lazy" className="size-full min-h-80 rounded-[20px] border border-line grayscale invert-[0.9] hue-rotate-180" />
  ) : (
    <div className="card flex size-full min-h-80 flex-col items-center justify-center gap-4 p-8 text-center">
      <MapPin className="size-8 text-violet-soft" aria-hidden />
      <p className="max-w-xs text-sm text-muted">{consentText}</p>
      <Button variant="secondary" size="sm" onClick={() => setLoad(true)}>
        {showLabel}
      </Button>
    </div>
  );
}
