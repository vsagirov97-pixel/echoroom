import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";
import { FaqForm } from "@/components/admin/FaqForm";

export const metadata: Metadata = { title: "Новый вопрос" };

async function New() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/faq" className="text-muted hover:text-fg">← Частые вопросы</Link></p>
      <PageTitle>Новый вопрос</PageTitle>
      <FaqForm value={{ question: {}, answer: {}, isPublished: true, sortOrder: 1000 }} />
    </>
  );
}

export default function NewFaqPage() {
  return (
    <Suspense fallback={<Loading />}>
      <New />
    </Suspense>
  );
}
