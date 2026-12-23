import type { Locale } from "./config";

/** Kept out of the dictionaries: error pages run in the browser and must not depend on loading anything. */
export const errorTexts: Record<Locale, { title: string; text: string; retry: string; home: string }> = {
  ru: { title: "Что-то пошло не так", text: "Страница не загрузилась. Попробуйте ещё раз — обычно это помогает.", retry: "Попробовать ещё раз", home: "На главную" },
  lv: { title: "Kaut kas nogāja greizi", text: "Lapu neizdevās ielādēt. Mēģiniet vēlreiz — parasti tas palīdz.", retry: "Mēģināt vēlreiz", home: "Uz sākumlapu" },
  en: { title: "Something went wrong", text: "The page did not load. Try again — that usually helps.", retry: "Try again", home: "To the home page" },
};
