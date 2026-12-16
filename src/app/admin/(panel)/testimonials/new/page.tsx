import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";
import { TestimonialForm } from "@/components/admin/TestimonialForm";

export const metadata: Metadata = { title: "Новый отзыв" };

async function New() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/testimonials" className="text-muted hover:text-fg">← Отзывы</Link></p>
      <PageTitle>Новый отзыв</PageTitle>
      <TestimonialForm value={{ authorName: "", text: "", language: "ru", source: null, consentConfirmed: false, isPublished: false, sortOrder: 100 }} />
    </>
  );
}

export default function NewTestimonialPage() {
  return (
    <Suspense fallback={<Loading />}>
      <New />
    </Suspense>
  );
}
