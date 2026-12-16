import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/auth";
import { categories } from "@/content/services";
import { Loading, PageTitle } from "@/components/admin/ui";
import { ServiceForm } from "@/components/admin/ServiceForm";

export const metadata: Metadata = { title: "Новая услуга" };

async function New({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN"]);
  const sp = await searchParams;
  const categoryId = categories.some((c) => c.id === sp.category) ? String(sp.category) : categories[0].id;
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/services" className="text-muted hover:text-fg">← Все услуги</Link></p>
      <PageTitle>Новая услуга</PageTitle>
      <ServiceForm
        isNew
        value={{
          id: "", categoryId, title: {}, description: {}, includes: [], duration: {},
          priceType: "INDIVIDUAL", priceAmount: null, priceUnit: null, priceDraft: true,
          bookingMode: categoryId === "vocal" ? "CALENDAR" : "PROJECT", popular: false, isActive: true, sortOrder: 1000,
        }}
      />
    </>
  );
}

export default function NewServicePage(props: PageProps<"/admin/services/new">) {
  return (
    <Suspense fallback={<Loading />}>
      <New searchParams={props.searchParams} />
    </Suspense>
  );
}
