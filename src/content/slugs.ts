/** Localized URL slugs for service categories. Kept separate so the proxy can import it cheaply. */
export const serviceCategorySlugs: Record<string, { ru: string; lv: string; en: string }> = {
  vocal: { ru: "zapis-vokala", lv: "vokala-ierakstisana", en: "vocal-recording" },
  mixing: { ru: "obrabotka-i-svedenie", lv: "apstrade-un-miksesana", en: "mixing-and-mastering" },
  repertoire: { ru: "podbor-repertuara", lv: "repertuara-izvele", en: "song-selection" },
  composition: { ru: "napisanie-muzyki", lv: "muzikas-komponesana", en: "music-composition" },
  arrangement: { ru: "aranzhirovki", lv: "aranzejumi", en: "arrangements" },
  lyrics: { ru: "napisanie-tekstov", lv: "dziesmu-teksti", en: "lyrics-writing" },
  fullProduction: { ru: "pesnya-pod-klyuch", lv: "dziesma-no-idejas", en: "full-song-production" },
};
