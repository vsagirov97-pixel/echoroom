import type { CategoryId } from "./types";

/** One photograph per kind of work: the same on the website and in the Telegram bot. */
export const scenes: Record<CategoryId, string> = {
  vocal: "/images/scenes/hero.jpg",
  mixing: "/images/scenes/mixing.jpg",
  repertoire: "/images/scenes/repertoire.jpg",
  composition: "/images/scenes/composition.jpg",
  arrangement: "/images/scenes/arrangement.jpg",
  lyrics: "/images/scenes/lyrics.jpg",
  fullProduction: "/images/scenes/fullProduction.jpg",
};
