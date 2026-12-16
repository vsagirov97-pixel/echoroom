import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { deleteTestimonialAction } from "../../../faq-review-actions";
import { Loading, PageTitle } from "@/components/admin/ui";
import { TestimonialForm } from "@/components/admin/TestimonialForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";

export const metadata: Metadata = { title: "Отзыв" };

async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const t = await db.testimonial.findUnique({ where: { id } });
  if (!t) notFound();
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/testimonials" className="text-muted hover:text-fg">← Отзывы</Link></p>
      <PageTitle>Отзыв: {t.authorName}</PageTitle>
      {sp.saved && <p role="status" className="mb-6 text-sm text-success">Отзыв добавлен.</p>}
      <TestimonialForm value={t} />
      <form action={deleteTestimonialAction} className="mt-10 border-t border-line pt-6">
        <input type="hidden" name="id" value={t.id} />
        <ConfirmButton message="Удалить отзыв? Это действие нельзя отменить." className="rounded-full border border-danger/40 px-5 py-2 text-sm font-semibold text-danger hover:bg-danger/5">
          Удалить отзыв
        </ConfirmButton>
      </form>
    </>
  );
}

export default function TestimonialPage(props: PageProps<"/admin/testimonials/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
