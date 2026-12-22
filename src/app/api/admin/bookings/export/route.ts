import { NextResponse } from "next/server";
import { answerValue, fieldLabels } from "@/components/admin/answers";
import { contactLabel, fmtRange, statusLabel, TZ, typeLabel } from "@/components/admin/labels";
import { currentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { xlsx } from "@/lib/server/xlsx";
import { zonedDateISO } from "@/domain/availability";

const time = (d: Date | null) => (d ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: TZ }).format(d) : null);
const year = (d: Date | null) => (d ? `${zonedDateISO(d, TZ).slice(0, 4)}, ` : "");

/** GET /api/admin/bookings/export — every booking as an Excel file. Owner/admin only; recorded in the audit log. */
export async function GET() {
  const user = await currentUser();
  if (!user || user.role === "EDITOR") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const bookings = await db.booking.findMany({ orderBy: { createdAt: "desc" } });
  const file = xlsx(
    "Заявки",
    [
      { title: "Номер", width: 15 },
      { title: "Получена", width: 18 },
      { title: "Статус", width: 16 },
      { title: "Тип", width: 18 },
      { title: "Услуга", width: 32 },
      { title: "Время сессии (Рига)", width: 32 },
      { title: "Имя", width: 24 },
      { title: "Email", width: 30 },
      { title: "Телефон", width: 18 },
      { title: "Связь", width: 12 },
      { title: "Язык", width: 8 },
      { title: "Комментарий клиента", width: 45 },
      { title: "Ответы", width: 60 },
      { title: "Внутренняя заметка", width: 45 },
    ],
    bookings.map((b) => [
      b.publicRef,
      time(b.createdAt),
      statusLabel[b.status],
      typeLabel[b.type],
      b.serviceTitle,
      b.startsAt && year(b.startsAt) + fmtRange(b.startsAt, b.endsAt),
      b.name,
      b.anonymizedAt ? "—" : b.email,
      b.phone,
      contactLabel[b.preferredContact],
      b.locale.toUpperCase(),
      b.comment,
      Object.entries(b.answers as Record<string, unknown>)
        .filter(([, v]) => v !== "" && v != null)
        .map(([k, v]) => `${fieldLabels[k] ?? k}: ${answerValue(k, v)}`)
        .join("\n"),
      b.internalNotes,
    ]),
  );
  await db.auditLog.create({ data: { userId: user.id, action: "booking.export", entity: "Booking", diff: { count: bookings.length } } });
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="bookings-${zonedDateISO(new Date(), TZ)}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
