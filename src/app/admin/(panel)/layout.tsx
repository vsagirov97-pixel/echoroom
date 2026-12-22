import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/server/auth";
import { logoutAction } from "../actions";
import { getSettings } from "@/lib/server/content";
import { Logo } from "@/components/site/Logo";

import type { Role } from "@/generated/prisma/enums";

const ALL: Role[] = ["OWNER", "ADMIN", "EDITOR"];
const MANAGERS: Role[] = ["OWNER", "ADMIN"];
const nav: { href: string; label: string; roles: Role[] }[] = [
  { href: "/admin", label: "Обзор", roles: ALL },
  { href: "/admin/bookings", label: "Заявки", roles: MANAGERS },
  { href: "/admin/services", label: "Услуги и цены", roles: MANAGERS },
  { href: "/admin/schedule", label: "Расписание", roles: MANAGERS },
  { href: "/admin/portfolio", label: "Портфолио", roles: ALL },
  { href: "/admin/about", label: "О студии", roles: ALL },
  { href: "/admin/testimonials", label: "Отзывы", roles: ALL },
  { href: "/admin/faq", label: "FAQ", roles: ALL },
  { href: "/admin/settings", label: "Настройки", roles: MANAGERS },
  { href: "/admin/notifications", label: "Уведомления", roles: MANAGERS },
  { href: "/admin/integrations", label: "Интеграции", roles: MANAGERS },
  { href: "/admin/privacy", label: "GDPR", roles: MANAGERS },
  { href: "/admin/users", label: "Пользователи", roles: ["OWNER"] },
  { href: "/admin/audit", label: "Журнал", roles: ["OWNER"] },
];

/** Only the sections the signed-in role may open. */
async function Nav() {
  const user = await requireUser();
  return (
    <>
      {nav
        .filter((n) => n.roles.includes(user.role))
        .map((n) => (
          <Link key={n.href} href={n.href} className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:bg-fg/5 hover:text-fg">
            {n.label}
          </Link>
        ))}
    </>
  );
}

async function UserBox() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-3 text-sm">
      <Link href="/admin/account" className="text-muted hover:text-fg">
        <span className="hidden max-w-32 truncate sm:block">{user.name}</span>
        <span className="sm:hidden">Аккаунт</span>
      </Link>
      <form action={logoutAction}>
        <button className="rounded-full border border-line px-4 py-1.5 font-medium hover:border-fg">Выйти</button>
      </form>
    </div>
  );
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { siteName } = await getSettings();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-elevated">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 md:h-16 md:flex-nowrap md:py-0">
          <div className="contents md:flex md:min-w-0 md:items-center md:gap-8">
            <Link href="/admin" aria-label="Обзор" className="order-1 md:order-none">
              <Logo name={siteName} className="font-display text-2xl leading-none" />
            </Link>
            <nav aria-label="Админка" className="order-3 -mx-2 flex w-full min-w-0 gap-1 overflow-x-auto md:order-none md:mx-0 md:w-auto">
              <Suspense fallback={null}>
                <Nav />
              </Suspense>
            </nav>
          </div>
          <div className="order-2">
            <Suspense fallback={<span className="h-8 w-20" />}>
              <UserBox />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
    </div>
  );
}
