import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { deletePortfolioAction } from "../../../portfolio-actions";
import { Loading, PageTitle } from "@/components/admin/ui";
import { PortfolioForm } from "@/components/admin/PortfolioForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";

export const metadata: Metadata = { title: "Работа" };

const m = (x: { id: string; storageKey: string; originalName: string } | null) => (x ? { id: x.id, url: `/media/${x.storageKey}`, name: x.originalName } : null);

async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const i = await db.portfolioItem.findUnique({ where: { id }, include: { audio: true, compareAudio: true, cover: true } });
  if (!i) notFound();
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/portfolio" className="text-muted hover:text-fg">← Портфолио</Link></p>
      <PageTitle>{i.title}</PageTitle>
      {sp.saved && <p role="status" className="mb-6 text-sm text-success">Работа добавлена.</p>}
      <PortfolioForm
        value={{
          id: i.id, title: i.title, artist: i.artist, category: i.category, description: i.description as never,
          audio: m(i.audio), compareAudio: m(i.compareAudio), cover: m(i.cover),
          rightsConfirmed: i.rightsConfirmed, isPublished: i.isPublished, sortOrder: i.sortOrder,
        }}
      />
      <form action={deletePortfolioAction} className="mt-10 border-t border-line pt-6">
        <input type="hidden" name="id" value={i.id} />
        <ConfirmButton message="Удалить работу? Это действие нельзя отменить." className="rounded-full border border-danger/40 px-5 py-2 text-sm font-semibold text-danger hover:bg-danger/5">Удалить работу</ConfirmButton>
      </form>
    </>
  );
}

export default function PortfolioItemPage(props: PageProps<"/admin/portfolio/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
