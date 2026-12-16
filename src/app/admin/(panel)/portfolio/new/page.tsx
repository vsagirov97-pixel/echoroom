import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";
import { PortfolioForm } from "@/components/admin/PortfolioForm";

export const metadata: Metadata = { title: "Новая работа" };

async function New() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/portfolio" className="text-muted hover:text-fg">← Портфолио</Link></p>
      <PageTitle>Новая работа</PageTitle>
      <PortfolioForm
        value={{ title: "", artist: null, category: "VOCAL", description: null, audio: null, compareAudio: null, cover: null, rightsConfirmed: false, isPublished: false, sortOrder: 100 }}
      />
    </>
  );
}

export default function NewPortfolioPage() {
  return (
    <Suspense fallback={<Loading />}>
      <New />
    </Suspense>
  );
}
