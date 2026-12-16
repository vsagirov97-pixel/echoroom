import { saveTestimonialAction } from "@/app/admin/faq-review-actions";
import { ActionForm } from "./Forms";
import { Check, Field, SaveButton, Select, TextArea } from "./Fields";
import { Panel } from "./ui";

export type TestimonialFormValue = {
  id?: string;
  authorName: string;
  text: string;
  language: string;
  source: string | null;
  consentConfirmed: boolean;
  isPublished: boolean;
  sortOrder: number;
};

export function TestimonialForm({ value }: { value: TestimonialFormValue }) {
  return (
    <ActionForm action={saveTestimonialAction} className="flex flex-col gap-6">
      {value.id && <input type="hidden" name="id" value={value.id} />}
      <Panel title="Отзыв">
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Автор" name="authorName" required defaultValue={value.authorName} hint="Как автор согласился быть подписан, например «Анна» или «Анна, певица»" className="sm:col-span-2" />
            <Select label="Язык отзыва" name="language" defaultValue={value.language} options={[["ru", "Русский"], ["lv", "Латышский"], ["en", "Английский"]]} />
          </div>
          <TextArea label="Текст" name="text" required rows={5} defaultValue={value.text} hint="Слово в слово, как написал автор. Не переводите и не «улучшайте» — на сайте отзыв показывается на языке оригинала." />
          <Field label="Источник (для себя)" name="source" defaultValue={value.source ?? ""} placeholder="Google, Instagram, лично…" />
        </div>
      </Panel>
      <Panel title="Публикация">
        <div className="flex flex-col gap-4">
          <Check
            name="consentConfirmed"
            defaultChecked={value.consentConfirmed}
            label="Автор согласен на публикацию"
            hint="Есть согласие автора показать этот текст и подпись на сайте. Без отметки отзыв не появится на сайте."
          />
          <Check name="isPublished" defaultChecked={value.isPublished} label="Показывать на сайте" />
          <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={value.sortOrder} className="max-w-[10rem]" />
        </div>
      </Panel>
      <div>
        <SaveButton>{value.id ? "Сохранить" : "Добавить отзыв"}</SaveButton>
      </div>
    </ActionForm>
  );
}
