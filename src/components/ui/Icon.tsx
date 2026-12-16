import { ListMusic, Layers, Mic, Music, PenLine, SlidersHorizontal, Sparkles, type LucideProps } from "lucide-react";
import type { ServiceCategory } from "@/content/types";

const map = {
  mic: Mic,
  sliders: SlidersHorizontal,
  listMusic: ListMusic,
  music: Music,
  layers: Layers,
  penLine: PenLine,
  sparkles: Sparkles,
} as const;

export function CategoryIcon({ name, ...props }: { name: ServiceCategory["icon"] } & LucideProps) {
  const Cmp = map[name];
  return <Cmp aria-hidden strokeWidth={1.6} {...props} />;
}
