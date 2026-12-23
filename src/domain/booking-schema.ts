/**
 * Booking request validation — shared by the client wizard and (stage 4) the server action.
 * Field sets depend on the service's booking mode.
 */
import { z } from "zod";

export const triState = z.enum(["yes", "no", "notSure"]);
export const contactMethod = z.enum(["phone", "email", "telegram", "whatsapp"]);

const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1).max(max);

export const calendarAnswers = z.object({
  task: required(2000),
  hasBackingTrack: triState,
  needsArrangement: triState.optional(),
  needsProcessing: triState,
  wishes: text(2000).optional(),
});

export const orderAnswers = z.object({
  task: required(2000),
  hasVocals: z.enum(["yes", "no"]),
  trackCount: z.coerce.number().int().min(1).max(100),
  filesLink: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(500)]).optional(),
  deadline: text(20).optional(),
  wishes: text(2000).optional(),
});

export const projectAnswers = z.object({
  task: required(4000),
  genre: text(100).optional(),
  mood: text(300).optional(),
  language: text(100).optional(),
  references: text(2000).optional(),
  stages: z.array(z.number().int().min(0).max(20)).max(20).optional(),
  budget: text(100).optional(),
  deadline: text(20).optional(),
  wishes: text(2000).optional(),
});

export const contactSchema = z
  .object({
    name: required(120),
    phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/)]).optional(),
    email: z.email().max(200),
    preferredContact: contactMethod,
    comment: text(2000).optional(),
    consent: z.literal(true),
  })
  .refine((v) => v.preferredContact === "email" || !!v.phone, {
    path: ["phone"],
    message: "phone_required",
    when: () => true, // report it together with the other errors, not after they are fixed
  });

export const slotSchema = z.object({
  start: z.iso.datetime(),
  durationMinutes: z.number().int().min(30).max(600),
});

export const bookingRequestSchema = z.object({
  serviceId: z.string().min(1).max(64),
  locale: z.enum(["ru", "lv", "en"]),
  answers: z.union([calendarAnswers, orderAnswers, projectAnswers]),
  slot: slotSchema.optional(),
  contact: contactSchema,
  /** Honeypot — must stay empty. */
  website: z.literal("").optional(),
  /** ms timestamp when the form was rendered — rejects instant bot submits. */
  startedAt: z.number().int(),
  /** Cloudflare Turnstile token (only when Turnstile is configured). */
  turnstileToken: z.string().max(4000).optional(),
});

/** From the Telegram bot: the answer goes to the chat, so an email isn't asked for. */
export const telegramRequestSchema = bookingRequestSchema.extend({
  contact: z.object({
    name: required(120),
    phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/)]).optional(),
    email: z.undefined().optional(),
    preferredContact: contactMethod,
    comment: z.undefined().optional(),
    consent: z.literal(true),
  }),
});

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

/** Returns the set of invalid field names for a step. */
export function invalidFields(schema: z.ZodType, value: unknown): Set<string> {
  const res = schema.safeParse(value);
  if (res.success) return new Set();
  return new Set(res.error.issues.map((i) => String(i.path[0] ?? "")));
}
