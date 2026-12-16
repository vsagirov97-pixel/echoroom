import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { saveSettingsAction } from "../../content-actions";
import { ActionForm } from "@/components/admin/Forms";
import { Field, LangFields, SaveButton } from "@/components/admin/Fields";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Настройки сайта" };

type L = { ru?: string; lv?: string; en?: string } | null;

async function Form() {
  await requireUser(["OWNER", "ADMIN"]);
  const s = await db.siteSettings.findUnique({ where: { id: 1 } });
  return (
    <>
      <PageTitle>Настройки сайта</PageTitle>
      <p className="mb-6 max-w-2xl text-sm text-muted">Пустые поля на сайте не показываются. Ничего не заполняйте «для примера» — посетители увидят это как настоящие данные.</p>
      <ActionForm action={saveSettingsAction} className="flex flex-col gap-6">
        <Panel title="Студия">
          <Field label="Название студии" name="siteName" required defaultValue={s?.siteName ?? "EchoRoom"} className="max-w-sm" />
        </Panel>
        <Panel title="Контакты">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Телефон" name="phone" type="tel" defaultValue={s?.phone ?? ""} placeholder="+371 …" />
            <Field label="Email" name="email" type="email" defaultValue={s?.email ?? ""} />
            <Field label="Telegram (имя пользователя)" name="telegram" defaultValue={s?.telegram ?? ""} placeholder="без @" />
            <Field label="WhatsApp (номер)" name="whatsapp" defaultValue={s?.whatsapp ?? ""} placeholder="371…" hint="Только цифры, с кодом страны" />
            <Field label="Instagram" name="instagram" defaultValue={s?.instagram ?? ""} placeholder="без @" />
          </div>
        </Panel>
        <Panel title="Адрес и часы работы">
          <div className="flex flex-col gap-5">
            <LangFields label="Адрес" name="address" value={s?.address as L} multiline rows={2} />
            <LangFields label="Часы работы (текст для посетителей)" name="openingHours" value={s?.openingHours as L} multiline rows={3} hint="Это только текст. Время, доступное для бронирования, задаётся в разделе «Расписание»." />
            <div className="grid max-w-md gap-4 sm:grid-cols-2">
              <Field label="Широта (карта)" name="geoLat" inputMode="decimal" defaultValue={s?.geoLat ?? ""} placeholder="56.95" />
              <Field label="Долгота (карта)" name="geoLng" inputMode="decimal" defaultValue={s?.geoLng ?? ""} placeholder="24.10" />
            </div>
          </div>
        </Panel>
        <div>
          <SaveButton />
        </div>
      </ActionForm>
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Form />
    </Suspense>
  );
}
