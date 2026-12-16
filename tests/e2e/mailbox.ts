import { readFileSync, existsSync } from "node:fs";

/** Messages captured by the local SMTP sink started in global-setup (no real email leaves the machine). */
export const MAILBOX_FILE = "test-results/mailbox.json";
export const SMTP_PORT = 2525;

export type Mail = { to: string[]; subject: string; text: string };

export function readMailbox(): Mail[] {
  if (!existsSync(MAILBOX_FILE)) return [];
  try {
    return JSON.parse(readFileSync(MAILBOX_FILE, "utf8")) as Mail[];
  } catch {
    return []; // caught mid-replace; the next poll reads the complete file
  }
}

/** Polls until a message matching `match` arrives (delivery runs after the HTTP response). */
export async function waitForMail(match: (m: Mail) => boolean, timeoutMs = 10_000): Promise<Mail> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const found = readMailbox().find(match);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("mail not received");
}
