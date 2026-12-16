import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { Loading, PageTitle } from "@/components/admin/ui";
import { ServiceForm, type ServiceFormValue } from "@/components/admin/ServiceForm";

export const metadata: Metadata = { title: "Услуга" };

async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["OWNER", "ADMIN"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await db.service.findUnique({ where: { id } });
  if (!s) notFound();
  const bookings = await db.booking.count({ where: { serviceId: s.id } });
  return (
    <>
      <p className="mb-3 text-sm"><Link href="/admin/services" className="text-muted hover:text-fg">← Все услуги</Link></p>
      <PageTitle>{(s.title as { ru: string }).ru}</PageTitle>
      {sp.saved && <p role="status" className="mb-6 text-sm text-success">Услуга создана.</p>}
      <p className="mb-6 text-sm text-muted">Идентификатор: <code>{s.id}</code> · заявок по услуге: {bookings}</p>
      <ServiceForm value={s as unknown as ServiceFormValue} />
    </>
  );
}

export default function ServiceEditPage(props: PageProps<"/admin/services/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
