import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/server/auth";
import { logoutAction } from "../actions";
import { getSettings } from "@/lib/server/content";
import { AdminNav } from "@/components/admin/AdminNav";
import { Logo } from "@/components/site/Logo";

import type { Role } from "@/generated/prisma/enums";

const ALL: Role[] = ["OWNER", "ADMIN", "EDITOR"];
const MANAGERS: Role[] = ["OWNER", "ADMIN"];
const nav: { title: string; items: { href: string; label: string; roles: Role[] }[] }[] = [
  {
    title: "Работа",
    items: [
      { href: "/admin", label: "Обзор", roles: ALL },
      { href: "/admin/bookings", label: "Заявки", roles: MANAGERS },
      { href: "/admin/schedule", label: "Расписание", roles: MANAGERS },
    ],
  },
  {
    title: "Сайт",
    items: [
      { href: "/admin/services", label: "Услуги и цены", roles: MANAGERS },
      { href: "/admin/portfolio", label: "Портфолио", roles: ALL },
      { href: "/admin/about", label: "О студии", roles: ALL },
      { href: "/admin/testimonials", label: "Отзывы", roles: ALL },
      { href: "/admin/faq", label: "FAQ", roles: ALL },
      { href: "/admin/settings", label: "Настройки", roles: MANAGERS },
    ],
  },
  {
    title: "Система",
    items: [
      { href: "/admin/notifications", label: "Уведомления", roles: MANAGERS },
      { href: "/admin/integrations", label: "Интеграции", roles: MANAGERS },
      { href: "/admin/privacy", label: "GDPR", roles: MANAGERS },
      { href: "/admin/users", label: "Пользователи", roles: ["OWNER"] },
      { href: "/admin/audit", label: "Журнал", roles: ["OWNER"] },
    ],
  },
];

/** Only the sections the signed-in role may open. */
async function Nav() {
  const user = await requireUser();
  const groups = nav
    .map((g) => ({ title: g.title, items: g.items.filter((n) => n.roles.includes(user.role)).map(({ href, label }) => ({ href, label })) }))
    .filter((g) => g.items.length);
  return <AdminNav groups={groups} />;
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
        <div className="mx-auto flex h-16 max-w-[88rem] items-center justify-between gap-6 px-5">
          <Link href="/admin" aria-label="Обзор">
            <Logo name={siteName} className="font-display text-2xl leading-none" />
          </Link>
          <Suspense fallback={<span className="h-8 w-20" />}>
            <UserBox />
          </Suspense>
        </div>
      </header>
      <div className="mx-auto max-w-[88rem] px-5 xl:flex xl:gap-10">
        <div className="pt-4 xl:sticky xl:top-0 xl:max-h-dvh xl:w-52 xl:shrink-0 xl:self-start xl:overflow-y-auto xl:-ml-3 xl:py-10">
          <Suspense fallback={<div className="h-8" />}>
            <Nav />
          </Suspense>
        </div>
        <main className="mx-auto w-full min-w-0 max-w-6xl py-8 xl:mx-0 xl:py-10">{children}</main>
      </div>
    </div>
  );
}
