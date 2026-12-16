import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";
import { portfolioCategories } from "@/components/admin/PortfolioForm";

export const metadata: Metadata = { title: "Портфолио" };

async function List() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const items = await db.portfolioItem.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  const cat = Object.fromEntries(portfolioCategories);
  return (
    <>
      <PageTitle aside={<Link href="/admin/portfolio/new" className="rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-canvas hover:bg-ink">+ Добавить работу</Link>}>
        Портфолио
      </PageTitle>
      {items.length === 0 ? (
        <p className="rounded-lg border border-line bg-elevated p-8 text-center text-muted">
          Работ пока нет. На сайте показан текст «Мы готовим подборку работ» — пока вы не опубликуете первую.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-elevated">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={`/admin/portfolio/${i.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-surface/60 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  <span className="font-semibold">{i.title}</span>
                  {i.artist && <span className="text-muted"> — {i.artist}</span>}
                  <span className="ml-2 text-xs text-subtle">{cat[i.category]}</span>
                </span>
                <span className="text-sm">
                  {i.isPublished ? <span className="text-success">На сайте</span> : !i.rightsConfirmed ? <span className="text-warning">Права не подтверждены</span> : <span className="text-muted">Черновик</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function PortfolioAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <List />
    </Suspense>
  );
}
