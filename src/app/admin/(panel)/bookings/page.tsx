import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import clsx from "clsx";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle, StatusBadge } from "@/components/admin/ui";
import { fmtDateTime, fmtRange, statusLabel, typeLabel } from "@/components/admin/labels";
import { BookingStatus } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Заявки" };

const filters: (BookingStatus | "ALL")[] = ["ALL", "NEW", "IN_REVIEW", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED"];

async function List({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN"]);
  const sp = await searchParams;
  const status = (Object.values(BookingStatus) as string[]).includes(String(sp.status)) ? (sp.status as BookingStatus) : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const now = new Date();
  const bookings = await db.booking.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ publicRef: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <>
      <PageTitle>Заявки</PageTitle>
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
          <input name="q" defaultValue={q} placeholder="Номер, имя или email" aria-label="Поиск" className="w-56 rounded-full border border-line bg-elevated px-4 py-1.5 text-sm" />
        </form>
      </div>

      {bookings.length === 0 ? (
        <p className="rounded-lg border border-line bg-elevated p-8 text-center text-muted">Заявок нет.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-elevated">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-subtle">
              <tr>
                <th className="px-4 py-3 font-semibold">Номер</th>
                <th className="px-4 py-3 font-semibold">Услуга</th>
                <th className="px-4 py-3 font-semibold">Время</th>
                <th className="px-4 py-3 font-semibold">Клиент</th>
                <th className="px-4 py-3 font-semibold">Статус</th>
                <th className="px-4 py-3 font-semibold">Получена</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bookings.map((b) => {
                const expired = ["NEW", "IN_REVIEW"].includes(b.status) && b.startsAt && b.holdExpiresAt && b.holdExpiresAt < now;
                return (
                  <tr key={b.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/admin/bookings/${b.id}`} className="hover:text-accent-ink">{b.publicRef}</Link>
                    </td>
                    <td className="px-4 py-3">
                      {b.serviceTitle}
                      <span className="block text-xs text-subtle">{typeLabel[b.type]}</span>
                    </td>
                    <td className="px-4 py-3">
                      {fmtRange(b.startsAt, b.endsAt)}
                      {expired && <span className="block text-xs text-warning">Удержание слота истекло</span>}
                    </td>
                    <td className="px-4 py-3">{b.name}<span className="block text-xs text-subtle">{b.email}</span></td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-3 text-muted">{fmtDateTime(b.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
