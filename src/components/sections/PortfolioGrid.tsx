"use client";

import { useState } from "react";
import clsx from "clsx";
import { AudioLines } from "lucide-react";
import type { PortfolioCategory, PortfolioTrack } from "@/content/types";
import { TrackPlayer, type PlayerLabels } from "@/components/audio/TrackPlayer";
import { track } from "@/lib/analytics";

type Props = {
  tracks: PortfolioTrack[];
  categoryLabels: Record<PortfolioCategory | "all", string>;
  playerLabels: PlayerLabels;
  emptyText: string;
  withFilter?: boolean;
  limit?: number;
};

export function PortfolioGrid({ tracks, categoryLabels, playerLabels, emptyText, withFilter = true, limit }: Props) {
  const [filter, setFilter] = useState<PortfolioCategory | "all">("all");
  const present = Array.from(new Set(tracks.map((t) => t.category)));
  const shown = tracks.filter((t) => filter === "all" || t.category === filter).slice(0, limit);

  if (!tracks.length) {
    return (
      <div className="card flex flex-col items-center gap-4 border-dashed px-6 py-14 text-center">
        <AudioLines className="size-8 text-subtle" aria-hidden />
        <p className="max-w-md text-muted">{emptyText}</p>
      </div>
    );
  }

  return (
    <div>
      {withFilter && present.length > 1 && (
        <div role="tablist" className="-mx-5 mb-8 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0">
          {(["all", ...present] as const).map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={filter === c}
              onClick={() => setFilter(c)}
              className={clsx(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                filter === c ? "border-fg bg-fg text-canvas" : "border-line text-muted hover:text-fg",
              )}
            >
              {categoryLabels[c]}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((t) => (
          <TrackPlayer
            key={t.id}
            title={t.title}
            artist={t.artist}
            category={categoryLabels[t.category]}
            coverUrl={t.coverUrl}
            src={t.audioUrl}
            compareSrc={t.compareAudioUrl}
            labels={playerLabels}
            onFirstPlay={() => track("portfolio_play", { track_id: t.id, category: t.category })}
          />
        ))}
      </div>
    </div>
  );
}
