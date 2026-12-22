import { productionStages } from "@/content/services";
import ru from "@/messages/ru.json";

/** Labels and values of the booking form answers, in the admin interface language. */
export const fieldLabels = ru.booking.fields as Record<string, string>;
const tri: Record<string, string> = { yes: ru.booking.yes, no: ru.booking.no, notSure: ru.booking.notSure };

export function answerValue(key: string, v: unknown): string {
  if (key === "stages" && Array.isArray(v)) return v.map((i) => productionStages[i]?.title.ru ?? `#${i}`).join(", ");
  if (typeof v === "string" && tri[v]) return tri[v];
  return String(v ?? "—");
}
