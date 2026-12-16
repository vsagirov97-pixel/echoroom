import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Частые вопросы" };

type L = { ru?: string; lv?: string; en?: string };

async function List() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const items = await db.faqItem.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return (
    <>
      <PageTitle aside={<Link href="/admin/faq/new" className="rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-canvas hover:bg-ink">+ Добавить вопрос</Link>}>
        Частые вопросы
      </PageTitle>
      {items.length === 0 ? (
        <p className="rounded-lg border border-line bg-elevated p-8 text-center text-muted">Вопросов нет — блок FAQ на сайте скрыт.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-elevated">
          {items.map((f) => {
            const q = f.question as L;
            const missing = (["lv", "en"] as const).filter((l) => !q[l]);
            return (
              <li key={f.id}>
                <Link href={`/admin/faq/${f.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-surface/60 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <span className={f.isPublished ? "" : "text-subtle"}>{q.ru}</span>
                  <span className="flex shrink-0 gap-3 text-xs">
                    {missing.length > 0 && <span className="text-warning">нет перевода: {missing.join(", ").toUpperCase()}</span>}
                    {!f.isPublished && <span className="text-subtle">скрыт</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function FaqAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <List />
    </Suspense>
  );
}
