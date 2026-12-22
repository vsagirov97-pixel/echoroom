"use client";

import { ErrorScreen } from "@/components/ErrorScreen";

export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} title="Раздел не открылся" text="Данные на сайте не пострадали. Попробуйте ещё раз; если не помогло — обновите страницу через минуту." retryLabel="Попробовать ещё раз" home="/admin" homeLabel="К обзору" />;
}
