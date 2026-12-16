import { categories } from "@/content/services";
import { saveServiceAction } from "@/app/admin/content-actions";
import { ActionForm } from "./Forms";
import { Check, Field, LangFields, SaveButton, Select } from "./Fields";
import { Panel } from "./ui";

type L = { ru?: string; lv?: string; en?: string };
export type ServiceFormValue = {
  id: string;
  categoryId: string;
  title: L;
  description: L;
  includes: L[];
  duration: L;
  priceType: string;
  priceAmount: number | null;
  priceUnit: string | null;
  priceDraft: boolean;
  bookingMode: string;
  popular: boolean;
  isActive: boolean;
  sortOrder: number;
};

export function ServiceForm({ value, isNew }: { value: ServiceFormValue; isNew?: boolean }) {
  const lines = (l: "ru" | "lv" | "en") => value.includes.map((i) => i[l] ?? "").join("\n");
  return (
    <ActionForm action={saveServiceAction} className="flex flex-col gap-6">
      <input type="hidden" name="isNew" value={isNew ? "1" : "0"} />
      {!isNew && <input type="hidden" name="id" value={value.id} />}

      <Panel title="Цена">
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Тип цены" name="priceType" defaultValue={value.priceType} options={[["FROM", "от …"], ["FIXED", "Фиксированная"], ["INDIVIDUAL", "Индивидуально"]]} />
          <Field label="Цена, €" name="priceEuro" inputMode="decimal" defaultValue={value.priceAmount != null ? String(value.priceAmount / 100).replace(".", ",") : ""} hint="Не нужна для «Индивидуально»" />
          <Select label="За что" name="priceUnit" defaultValue={value.priceUnit ?? ""} options={[["", "—"], ["HOUR", "за час"], ["TRACK", "за трек"], ["PROJECT", "за проект"]]} />
        </div>
        <div className="mt-4">
          <Check name="priceDraft" defaultChecked={value.priceDraft} label="Цена предварительная" hint="Снимите отметку, когда подтвердите цену — тогда пометка «предварительно» исчезнет с сайта." />
        </div>
      </Panel>

      <Panel title="Основное">
        <div className="grid gap-4 sm:grid-cols-3">
          {isNew && <Field label="Идентификатор (для ссылок)" name="id" required pattern="[a-z0-9\-]{2,64}" placeholder="naprimer-zapis-dueta" hint="Латиница, цифры, дефис. Изменить потом нельзя." />}
          <Select label="Направление" name="categoryId" defaultValue={value.categoryId} options={categories.map((c) => [c.id, c.title.ru])} />
          <Select label="Как бронируется" name="bookingMode" defaultValue={value.bookingMode} options={[["CALENDAR", "Время в календаре"], ["ORDER", "Заказ (файлы клиента)"], ["PROJECT", "Проект (обсуждение)"]]} />
          <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={value.sortOrder} hint="Меньше — выше в списке" />
        </div>
        <div className="mt-4 flex flex-wrap gap-6">
          <Check name="isActive" defaultChecked={value.isActive} label="Показывать на сайте" hint="Скрытую услугу нельзя забронировать; прошлые заявки сохраняются." />
          <Check name="popular" defaultChecked={value.popular} label="Популярная" />
        </div>
      </Panel>

      <Panel title="Тексты">
        <div className="flex flex-col gap-5">
          <LangFields label="Название" name="title" value={value.title} required={false} hint="Русское название обязательно." />
          <LangFields label="Описание" name="description" value={value.description} multiline />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Что входит (каждый пункт с новой строки)</legend>
            <div className="grid gap-2 lg:grid-cols-3">
              {(["ru", "lv", "en"] as const).map((l) => (
                <label key={l} className="flex flex-col gap-1 text-xs font-semibold uppercase text-subtle">
                  {l}
                  <textarea name={`includes.${l}`} defaultValue={lines(l)} rows={5} aria-label={`Что входит (${l.toUpperCase()})`} className="w-full rounded-md border border-line bg-elevated px-3 py-2.5 text-[15px] font-normal normal-case text-fg focus:border-accent focus:outline-none" />
                </label>
              ))}
            </div>
          </fieldset>
          <LangFields label="Длительность / срок" name="duration" value={value.duration} />
        </div>
      </Panel>

      <div>
        <SaveButton>{isNew ? "Создать услугу" : "Сохранить"}</SaveButton>
      </div>
    </ActionForm>
  );
}
