/**
 * Keeps short words (в, и, с, no, a…) with the word after them and a dash with the word before it,
 * so a line never ends in a dangling preposition or starts with a dash.
 * A pair written with a slash (до/после) is not split either.
 */
export function nb(text: string): string {
  return text.replace(/(?<=^|[\s(«„“])(\p{L}{1,2}) (?=\S)/gu, "$1\u00a0").replace(/ (?=[—–] )/g, "\u00a0").replace(/(?<=\p{L})\/(?=\p{L})/gu, "\u2060/\u2060");
}
