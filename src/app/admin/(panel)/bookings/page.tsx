import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import clsx from "clsx";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle, StatusBadge } from "@/components/admin/ui";
import { fmtDateTime, fmtRange, statusLabel, typeLabel } from "@/components/admin/labels";
import { BookingStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { deliverDueLater } from "@/lib/server/notify";

export const metadata: Metadata = { title: "Заявки" };

const PER_PAGE = 50;

const filters: (BookingStatus | "ALL")[] = ["ALL", "NEW", "IN_REVIEW", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED"];

async function List({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN"]);
  const sp = await searchParams;
  const status = (Object.values(BookingStatus) as string[]).includes(String(sp.status)) ? (sp.status as BookingStatus) : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const now = new Date();
  const where: Prisma.BookingWhereInput = {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ publicRef: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
  };
  const total = await db.booking.count({ where });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const bookings = await db.booking.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE });
  const pageHref = (n: number) => `/admin/bookings?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), page: String(n) })}`;
  await deliverDueLater();

  return (
    <>
      <PageTitle
        aside={
          // A plain link: this is a file, not a page to prefetch or navigate to.
          <a href="/api/admin/bookings/export" download className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-fg">
            Скачать все (Excel)
          </a>
        }
      >
        Заявки
      </PageTitle>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {filters.map((f) => {
          const active = (f === "ALL" && !status) || f === status;
          return (
            <Link
              key={f}
              href={f === "ALL" ? "/admin/bookings" : `/admin/bookings?status=${f}`}
              aria-current={active ? "page" : undefined}
              className={clsx("rounded-full border px-3 py-1.5 text-sm font-medium", active ? "border-fg bg-fg text-canvas" : "border-line hover:border-fg")}
            >
              {f === "ALL" ? "Все" : statusLabel[f]}
            </Link>
          );
        })}
        <form className="ml-auto" role="search">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Номер, имя, email, тел." aria-label="Поиск" className="w-56 rounded-full border border-line bg-elevated px-4 py-1.5 text-sm" />
        </form>
      </div>

      {bookings.length === 0 ? (
        <p className="rounded-lg border border-line bg-elevated p-8 text-center text-muted">Заявок нет.</p>
      ) : (
        <div className="overflow-x-auto lg:rounded-lg lg:border lg:border-line lg:bg-elevated">
          {/* Below lg every row becomes a card: number and status on top, then service, time and client. */}
          <table className="w-full text-left text-sm max-lg:block lg:min-w-[860px]">
            <thead className="border-b max-lg:hidden border-line text-xs uppercase tracking-wider text-subtle">
              <tr>
                <th className="px-4 py-3 font-semibold">Номер</th>
                <th className="px-4 py-3 font-semibold">Услуга</th>
                <th className="px-4 py-3 font-semibold">Время</th>
                <th className="px-4 py-3 font-semibold">Клиент</th>
                <th className="px-4 py-3 font-semibold">Статус</th>
                <th className="px-4 py-3 font-semibold">Получена</th>
              </tr>
            </thead>
            <tbody className="max-lg:flex max-lg:flex-col max-lg:gap-3 lg:divide-y lg:divide-line">
              {bookings.map((b) => {
                const expired = ["NEW", "IN_REVIEW"].includes(b.status) && b.startsAt && b.holdExpiresAt && b.holdExpiresAt < now;
                return (
                  <tr key={b.id} className="relative hover:bg-surface/60 max-lg:grid max-lg:grid-cols-[1fr_auto] max-lg:gap-x-3 max-lg:gap-y-2 max-lg:rounded-lg max-lg:border max-lg:border-line max-lg:bg-elevated max-lg:p-4">
                    <td className="font-semibold whitespace-nowrap max-lg:text-base lg:px-4 lg:py-3">
                      <Link href={`/admin/bookings/${b.id}`} className="hover:text-accent-ink max-lg:after:absolute max-lg:after:inset-0">{b.publicRef}</Link>
                    </td>
                    <td className="max-lg:order-2 max-lg:col-span-2 max-lg:text-base lg:px-4 lg:py-3">
                      {b.serviceTitle}
                      <span className="block text-xs text-subtle">{typeLabel[b.type]}</span>
                    </td>
                    <td className={clsx("max-lg:order-3 max-lg:col-span-2 lg:px-4 lg:py-3", !b.startsAt && "max-lg:hidden")}>
                      {fmtRange(b.startsAt, b.endsAt)}
                      {expired && <span className="block text-xs text-warning">Время не удерживается</span>}
                    </td>
                    <td className="min-w-0 max-lg:order-4 max-lg:col-span-2 lg:px-4 lg:py-3">{b.name}<span className="block text-xs break-all text-subtle">{b.email ?? "Telegram-бот"}</span></td>
                    <td className="max-lg:order-1 lg:px-4 lg:py-3"><StatusBadge status={b.status} /></td>
                    <td className="whitespace-nowrap text-muted max-lg:order-5 max-lg:col-span-2 max-lg:text-xs lg:px-4 lg:py-3"><span className="lg:hidden">Получена </span>{fmtDateTime(b.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Страницы" className="mt-4 flex items-center justify-between gap-3 text-sm">
          {page > 1 ? <Link href={pageHref(page - 1)} className="font-semibold underline underline-offset-2">← Новее</Link> : <span />}
          <span className="text-muted">Страница {page} из {pages} · всего {total}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className="font-semibold underline underline-offset-2">Старше →</Link> : <span />}
        </nav>
      )}
    </>
  );
}

export default function BookingsPage(props: PageProps<"/admin/bookings">) {
  return (
    <Suspense fallback={<Loading />}>
      <List searchParams={props.searchParams} />
    </Suspense>
  );
}
