"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";

export type NavGroup = { title: string; items: { href: string; label: string }[] };

/**
 * Admin sections. Wide screens: a column on the left with every section in view. Narrower windows:
 * the same links wrap into lines. Phones: one line to swipe, which opens at the current section.
 */
export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = nav.current;
    const current = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && current) row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }, [path]);
  return (
    <nav
      ref={nav}
      aria-label="Админка"
      className="relative -mx-5 flex gap-1 overflow-x-auto px-2 [scrollbar-width:none] md:-mx-3 md:flex-wrap md:overflow-visible md:px-0 xl:mx-0 xl:flex-col xl:flex-nowrap xl:gap-6 [&::-webkit-scrollbar]:hidden"
    >
      {groups.map((g) => (
        <div key={g.title} className="contents xl:flex xl:flex-col xl:gap-0.5">
          <p className="hidden px-3 pb-1 text-xs font-medium text-subtle xl:block">{g.title}</p>
          {g.items.map((n) => {
            const active = n.href === "/admin" ? path === n.href : path === n.href || path.startsWith(`${n.href}/`);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors xl:rounded-lg xl:py-2",
                  active ? "bg-fg text-canvas" : "text-muted hover:bg-fg/5 hover:text-fg",
                )}
              >
                {n.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
