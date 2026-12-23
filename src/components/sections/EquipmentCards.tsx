import Image from "next/image";
import { Mic, Speaker, Headphones, SlidersHorizontal, CircleDot } from "lucide-react";
import type { EquipmentView } from "@/lib/server/content";
import type { Locale } from "@/i18n/config";

/** Picks an icon from the group title for items without a photo; never invents details about the item. */
function iconFor(title: string) {
  const t = title.toLowerCase();
  if (/микроф|mikrof|microph/.test(t)) return Mic;
  if (/монитор|monitor|акуст|akust|speaker/.test(t)) return Speaker;
  if (/наушн|austiņ|headphon/.test(t)) return Headphones;
  if (/интерф|interf|предус|preamp|priekšpast/.test(t)) return SlidersHorizontal;
  return CircleDot;
}

export function EquipmentCards({ groups, locale, limit }: { groups: EquipmentView[]; locale: Locale; limit?: number }) {
  const cards = groups.flatMap((g) => g.items.map((it) => ({ ...it, group: g.title[locale] || g.title.ru || "" })));
  const shown = limit ? cards.slice(0, limit) : cards;
  return (
    <ul className={shown.length % 3 === 0 || shown.length > 4 ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "grid gap-4 md:grid-cols-2"}>
      {shown.map((it) => {
        const Icon = iconFor(it.group);
        return (
          <li key={it.id} className="flex items-stretch overflow-hidden rounded-lg border border-line bg-elevated">
            <div className="relative aspect-square w-2/5 shrink-0 bg-surface">
              {it.photoUrl ? (
                <Image src={it.photoUrl} alt={it.name} fill sizes="(min-width: 768px) 20vw, 40vw" className="object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-accent">
                  <Icon className="size-16" strokeWidth={1.2} aria-hidden />
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-1 p-5 lg:px-8">
              <span className="text-base text-muted">{it.group}</span>
              <span className="font-display text-2xl leading-tight lg:text-3xl">{it.name}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
