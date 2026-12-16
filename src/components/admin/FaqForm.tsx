import { saveFaqAction } from "@/app/admin/faq-review-actions";
import { ActionForm } from "./Forms";
import { Check, Field, LangFields, SaveButton } from "./Fields";
import { Panel } from "./ui";

type L = { ru?: string; lv?: string; en?: string };
export type FaqFormValue = { id?: string; question: L; answer: L; isPublished: boolean; sortOrder: number };

export function FaqForm({ value }: { value: FaqFormValue }) {
  return (
    <ActionForm action={saveFaqAction} className="flex flex-col gap-6">
      {value.id && <input type="hidden" name="id" value={value.id} />}
      <Panel title="Вопрос и ответ">
        <div className="flex flex-col gap-5">
          <LangFields label="Вопрос" name="question" value={value.question} hint="Русский обязателен. Если язык не заполнен, на этой версии сайта вопрос не показывается." />
          <LangFields label="Ответ" name="answer" value={value.answer} multiline rows={4} />
        </div>
      </Panel>
      <Panel title="Публикация">
        <div className="flex flex-col gap-4">
          <Check name="isPublished" defaultChecked={value.isPublished} label="Показывать на сайте" />
          <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={value.sortOrder} className="max-w-[10rem]" hint="Меньше — выше" />
        </div>
      </Panel>
      <div>
        <SaveButton>{value.id ? "Сохранить" : "Добавить вопрос"}</SaveButton>
      </div>
    </ActionForm>
  );
}
