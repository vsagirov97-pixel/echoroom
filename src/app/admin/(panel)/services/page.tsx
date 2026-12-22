import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { categories } from "@/content/services";
import { Loading, PageTitle } from "@/components/admin/ui";
import { formatEuro } from "@/components/ui/PriceTag";

export const metadata: Metadata = { title: "Услуги и цены" };

const unit: Record<string, string> = { HOUR: "/ час", PROJECT: "/ проект", TRACK: "/ трек" };
const mode: Record<string, string> = { CALENDAR: "Календарь", ORDER: "Заказ", PROJECT: "Проект" };

function price(s: { priceType: string; priceAmount: number | null; priceUnit: string | null }) {
  if (s.priceType === "INDIVIDUAL" || s.priceAmount == null) return "Индивидуально";
  return `${s.priceType === "FROM" ? "от " : ""}${formatEuro(s.priceAmount, "ru")} ${s.priceUnit ? unit[s.priceUnit] : ""}`.trim();
}

async function List() {
  await requireUser(["OWNER", "ADMIN"]);
  const services = await db.service.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const drafts = services.filter((s) => s.isActive && s.priceDraft && s.priceType !== "INDIVIDUAL").length;
  return (
    <>
      <PageTitle>Услуги и цены</PageTitle>
      {drafts > 0 && (
        <p className="mb-6 rounded-lg border border-warning/30 bg-warning/5 p-4 text-sm text-warning">
          Цен с пометкой «предварительно»: {drafts}. На сайте они показаны как предварительные, пока вы не снимете отметку в карточке услуги.
        </p>
      )}
      <div className="flex flex-col gap-8">
        {categories.map((c) => {
          const items = services.filter((s) => s.categoryId === c.id);
          return (
            <section key={c.id}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
                <h2 className="text-3xl">{c.title.ru}</h2>
                <Link href={`/admin/services/new?category=${c.id}`} className="shrink-0 rounded-full border border-line px-4 py-1.5 text-sm font-medium whitespace-nowrap hover:border-fg">
                  + Добавить услугу
                </Link>
              </div>
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-elevated">
                {items.map((s) => (
                  <li key={s.id}>
                    <Link href={`/admin/services/${s.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-surface/60 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                      <span className={s.isActive ? "" : "text-subtle line-through"}>
                        {(s.title as { ru: string }).ru}
                        <span className="ml-2 text-xs text-subtle no-underline">{mode[s.bookingMode]}</span>
                      </span>
                      <span className="flex items-center gap-3 text-sm">
                        {!s.isActive && <span className="text-subtle">скрыта</span>}
                        {s.priceDraft && s.priceType !== "INDIVIDUAL" && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">предварительно</span>}
                        <span className="font-semibold tabular-nums">{price(s)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {!items.length && <li className="px-4 py-3 text-sm text-muted">В этом направлении пока нет услуг.</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function ServicesAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <List />
    </Suspense>
  );
}
