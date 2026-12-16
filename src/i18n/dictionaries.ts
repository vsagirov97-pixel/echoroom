import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import type ru from "@/messages/ru.json";

export type Dictionary = typeof ru;

const loaders: Record<Locale, () => Promise<Dictionary>> = {
  ru: () => import("@/messages/ru.json").then((m) => m.default),
  lv: () => import("@/messages/lv.json").then((m) => m.default),
  en: () => import("@/messages/en.json").then((m) => m.default),
};

/** Current locale from the [lang] root segment (server components only). */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  if (!isLocale(value)) notFound();
  return value;
}

export async function getDictionary(locale?: Locale): Promise<Dictionary> {
  return loaders[locale ?? (await getLocale())]();
}
