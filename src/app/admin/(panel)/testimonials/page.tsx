import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Отзывы" };

async function List() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const items = await db.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return (
    <>
      <PageTitle aside={<Link href="/admin/testimonials/new" className="rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-canvas hover:bg-ink">+ Добавить отзыв</Link>}>
        Отзывы
      </PageTitle>
      <p className="mb-6 max-w-2xl text-sm text-muted">Только настоящие отзывы клиентов и только с их согласия. Пока опубликованных отзывов нет, блок отзывов на сайте не показывается.</p>
      {items.length === 0 ? (
        <p className="rounded-lg border border-line bg-elevated p-8 text-center text-muted">Отзывов пока нет.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-elevated">
          {items.map((t) => (
            <li key={t.id}>
              <Link href={`/admin/testimonials/${t.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-surface/60 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <span>
                  <span className="font-semibold">{t.authorName}</span>
                  <span className="ml-2 text-xs uppercase text-subtle">{t.language}</span>
                  <span className="block truncate text-sm text-muted sm:max-w-xl">{t.text}</span>
                </span>
                <span className="shrink-0 text-sm">
                  {t.isPublished ? <span className="text-success">На сайте</span> : !t.consentConfirmed ? <span className="text-warning">Нет согласия автора</span> : <span className="text-muted">Черновик</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function TestimonialsAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <List />
    </Suspense>
  );
}
