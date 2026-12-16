import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { deleteFaqAction } from "../../../faq-review-actions";
import { Loading, PageTitle } from "@/components/admin/ui";
import { FaqForm } from "@/components/admin/FaqForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";

export const metadata: Metadata = { title: "Вопрос" };

async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const f = await db.faqItem.findUnique({ where: { id } });
  if (!f) notFound();
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/faq" className="text-muted hover:text-fg">← Частые вопросы</Link></p>
      <PageTitle>Вопрос</PageTitle>
      {sp.saved && <p role="status" className="mb-6 text-sm text-success">Вопрос добавлен.</p>}
      <FaqForm value={{ id: f.id, question: f.question as never, answer: f.answer as never, isPublished: f.isPublished, sortOrder: f.sortOrder }} />
      <form action={deleteFaqAction} className="mt-10 border-t border-line pt-6">
        <input type="hidden" name="id" value={f.id} />
        <ConfirmButton message="Удалить вопрос? Это действие нельзя отменить." className="rounded-full border border-danger/40 px-5 py-2 text-sm font-semibold text-danger hover:bg-danger/5">
          Удалить вопрос
        </ConfirmButton>
      </form>
    </>
  );
}

export default function FaqItemPage(props: PageProps<"/admin/faq/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
