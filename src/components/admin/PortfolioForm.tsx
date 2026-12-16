import { savePortfolioAction } from "@/app/admin/portfolio-actions";
import { ActionForm } from "./Forms";
import { Check, Field, LangFields, SaveButton, Select } from "./Fields";
import { MediaInput } from "./MediaInput";
import { Panel } from "./ui";

type M = { id: string; url: string; name: string } | null;
export type PortfolioFormValue = {
  id?: string;
  title: string;
  artist: string | null;
  category: string;
  description: { ru?: string; lv?: string; en?: string } | null;
  audio: M;
  compareAudio: M;
  cover: M;
  rightsConfirmed: boolean;
  isPublished: boolean;
  sortOrder: number;
};

export const portfolioCategories: [string, string][] = [
  ["VOCAL", "Запись вокала"],
  ["MIXING", "Сведение"],
  ["PROCESSING", "Обработка"],
  ["ARRANGEMENT", "Аранжировка"],
  ["FULL_CYCLE", "Полный цикл"],
  ["MUSIC", "Музыка"],
];

export function PortfolioForm({ value }: { value: PortfolioFormValue }) {
  return (
    <ActionForm action={savePortfolioAction} className="flex flex-col gap-6">
      {value.id && <input type="hidden" name="id" value={value.id} />}
      <Panel title="Трек">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Название" name="title" required defaultValue={value.title} className="lg:col-span-2" />
          <Field label="Исполнитель" name="artist" defaultValue={value.artist ?? ""} hint="Только с согласия исполнителя" />
          <Select label="Категория" name="category" defaultValue={value.category} options={portfolioCategories} />
        </div>
        <div className="mt-5">
          <LangFields label="Описание (необязательно)" name="description" value={value.description} multiline rows={2} />
        </div>
      </Panel>
      <Panel title="Файлы">
        <div className="flex flex-col gap-6">
          <MediaInput name="audioId" label="Аудио — готовая версия («После»)" kind="AUDIO" initial={value.audio} required hint="MP3, WAV, FLAC, M4A или OGG, до 100 МБ. Для сайта лучше MP3 320 кбит/с." />
          <MediaInput name="compareAudioId" label="Аудио — исходная версия («До»), для сравнения" kind="AUDIO" initial={value.compareAudio} hint="Необязательно. Тот же фрагмент и та же длина — тогда переключение До/После идёт с той же секунды." />
          <MediaInput name="coverId" label="Обложка" kind="IMAGE" initial={value.cover} hint="JPG, PNG или WebP, до 10 МБ, квадратная." />
        </div>
      </Panel>
      <Panel title="Публикация">
        <div className="flex flex-col gap-4">
          <Check
            name="rightsConfirmed"
            defaultChecked={value.rightsConfirmed}
            label="Права на публикацию подтверждены"
            hint="Есть согласие исполнителя, а для каверов и чужих минусов — разрешение правообладателя. Без этой отметки работа не появится на сайте."
          />
          <Check name="isPublished" defaultChecked={value.isPublished} label="Показывать на сайте" />
          <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={value.sortOrder} className="max-w-[10rem]" />
        </div>
      </Panel>
      <div>
        <SaveButton>{value.id ? "Сохранить" : "Добавить работу"}</SaveButton>
      </div>
    </ActionForm>
  );
}
