import { Suspense } from "react";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { addPhotoAction, deleteEquipmentGroupAction, deletePhotoAction, saveEquipmentGroupAction, setEquipmentPhotoAction, updatePhotoAction } from "../../about-actions";
import { ActionForm } from "@/components/admin/Forms";
import { Check, Field, LangFields, SaveButton, TextArea } from "@/components/admin/Fields";
import { MediaInput } from "@/components/admin/MediaInput";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";

export const metadata: Metadata = { title: "О студии" };

type L = { ru?: string; lv?: string; en?: string };
const dangerBtn = "rounded-full border border-danger/40 px-4 py-1.5 text-sm font-semibold text-danger hover:bg-danger/5";

async function Content() {
  await requireUser(["OWNER", "ADMIN", "EDITOR"]);
  const [photos, groups] = await Promise.all([
    db.studioPhoto.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { media: true } }),
    db.equipmentGroup.findMany({ orderBy: { sortOrder: "asc" }, include: { items: { orderBy: { sortOrder: "asc" }, include: { media: true } } } }),
  ]);
  return (
    <>
      <PageTitle>О студии</PageTitle>

      <section aria-labelledby="photos" className="mb-12">
        <h2 id="photos" className="mb-2 text-3xl">Фото студии</h2>
        <p className="mb-5 max-w-2xl text-sm text-muted">
          Только настоящие фото студии. Первое по порядку заменит заглушку в главном блоке сайта, второе — в блоке «О студии». Пока фото нет, галерея на сайте скрыта.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          {photos.map((p, i) => (
            <Panel key={p.id}>
              <div className="flex gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview */}
                <img src={`/media/${p.media.storageKey}`} alt="" className="size-28 shrink-0 rounded object-cover" />
                <ActionForm action={updatePhotoAction} className="flex flex-1 flex-col gap-3">
                  <input type="hidden" name="id" value={p.id} />
                  <LangFields label={`Описание фото ${i + 1}`} name="alt" value={p.alt as L} />
                  <div className="flex flex-wrap items-end gap-4">
                    <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={p.sortOrder} className="w-28" aria-label={`Порядок фото ${i + 1}`} />
                    <Check name="isPublished" defaultChecked={p.isPublished} label="На сайте" aria-label={`Фото ${i + 1} на сайте`} />
                    <SaveButton />
                  </div>
                </ActionForm>
              </div>
              <form action={deletePhotoAction} className="mt-3 text-right">
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton message="Удалить фото?" className={dangerBtn}>Удалить фото {i + 1}</ConfirmButton>
              </form>
            </Panel>
          ))}
        </div>
        <Panel title="Добавить фото" className="mt-4">
          <ActionForm action={addPhotoAction} className="flex flex-col gap-4">
            <MediaInput name="mediaId" label="Фото" kind="IMAGE" initial={null} hint="JPG, PNG или WebP, до 10 МБ. Горизонтальные или квадратные кадры смотрятся лучше." />
            <LangFields label="Что на фото" name="alt" value={null} hint="Например: «Вокальная кабина с микрофоном на стойке». Русский обязателен." />
            <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={photos.length * 10} className="w-28" />
            <div>
              <SaveButton>Добавить фото</SaveButton>
            </div>
          </ActionForm>
        </Panel>
      </section>

      <section aria-labelledby="equipment">
        <h2 id="equipment" className="mb-2 text-3xl">Оборудование</h2>
        <p className="mb-5 max-w-2xl text-sm text-muted">
          Указывайте только то, что действительно есть в студии. Список показывается на главной (блок «На чём мы работаем») и на странице «О студии»; пока он пуст, блоки скрыты. К каждой позиции можно добавить своё фото — без фото на сайте показывается аккуратная карточка с названием.
        </p>
        <div className="flex flex-col gap-4">
          {groups.map((g, i) => (
            <Panel key={g.id}>
              <ActionForm action={saveEquipmentGroupAction} className="flex flex-col gap-4">
                <input type="hidden" name="id" value={g.id} />
                <LangFields label={`Группа ${i + 1}`} name="title" value={g.title as L} />
                <TextArea label={`Позиции группы ${i + 1} (по одной в строке)`} name="items" rows={4} defaultValue={g.items.map((x) => x.name).join("\n")} />
                <div className="flex items-end gap-4">
                  <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={g.sortOrder} className="w-28" aria-label={`Порядок группы ${i + 1}`} />
                  <SaveButton />
                </div>
              </ActionForm>
              {g.items.length > 0 && (
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="mb-3 font-sans text-sm font-semibold uppercase tracking-wider text-subtle">Фото позиций</h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    {g.items.map((it) => (
                      <div key={it.id} className="rounded-lg border border-line p-4">
                        <p className="mb-3 font-semibold">{it.name}</p>
                        <ActionForm action={setEquipmentPhotoAction} className="flex flex-col gap-3">
                          <input type="hidden" name="id" value={it.id} />
                          <MediaInput
                            name="mediaId"
                            label={`Фото: ${it.name}`}
                            kind="IMAGE"
                            initial={it.media ? { id: it.media.id, url: `/media/${it.media.storageKey}`, name: it.media.originalName } : null}
                            hint="Только своё фото этой техники. JPG, PNG или WebP. Чтобы убрать фото — «Убрать», затем «Сохранить фото»."
                          />
                          <div>
                            <SaveButton>Сохранить фото</SaveButton>
                          </div>
                        </ActionForm>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <form action={deleteEquipmentGroupAction} className="mt-3 text-right">
                <input type="hidden" name="id" value={g.id} />
                <ConfirmButton message="Удалить группу вместе с позициями?" className={dangerBtn}>Удалить группу {i + 1}</ConfirmButton>
              </form>
            </Panel>
          ))}
          <Panel title="Новая группа">
            <ActionForm action={saveEquipmentGroupAction} className="flex flex-col gap-4">
              <LangFields label="Название группы" name="title" value={null} hint="Например: Микрофоны / Mikrofoni / Microphones" />
              <TextArea label="Позиции (по одной в строке)" name="items" rows={4} />
              <Field label="Порядок" name="sortOrder" type="number" min={0} defaultValue={groups.length * 10} className="w-28" />
              <div>
                <SaveButton>Добавить группу</SaveButton>
              </div>
            </ActionForm>
          </Panel>
        </div>
      </section>
    </>
  );
}

export default function AboutAdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Content />
    </Suspense>
  );
}
