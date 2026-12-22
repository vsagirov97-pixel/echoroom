/**
 * Seed: only technical defaults, never invented business data.
 * - ScheduleSettings: default hours so booking works; flagged `confirmedByOwner: false`
 *   until the owner saves real opening hours in the admin panel.
 * No admin user is created here — use `npm run admin:create` (no default passwords).
 */
import { db } from "../scripts/db";
import { defaultSchedule } from "../src/content/schedule";
import { seedServices } from "../src/content/services";
import { seedFaq } from "../src/content/faq-seed";
import { seedEquipment } from "../src/content/equipment-seed";

export async function seed() {
  await db.scheduleSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      timezone: defaultSchedule.timezone,
      weeklyHours: defaultSchedule.weeklyHours,
      slotStepMinutes: defaultSchedule.slotStepMinutes,
      bufferMinutes: defaultSchedule.bufferMinutes,
      minNoticeHours: defaultSchedule.minNoticeHours,
      maxAdvanceDays: defaultSchedule.maxAdvanceDays,
      allowedDurations: defaultSchedule.allowedDurations,
      pendingHoldHours: 24,
      confirmedByOwner: false,
    },
  });

  // Services: create missing rows only — never overwrite what the owner edited.
  const mode = { calendar: "CALENDAR", order: "ORDER", project: "PROJECT" } as const;
  let created = 0;
  for (const [i, s] of seedServices.entries()) {
    const exists = await db.service.findUnique({ where: { id: s.id }, select: { id: true } });
    if (exists) continue;
    await db.service.create({
      data: {
        id: s.id,
        categoryId: s.categoryId,
        title: s.title,
        description: s.description,
        includes: s.includes,
        duration: s.duration,
        priceType: s.price.type === "fixed" ? "FIXED" : s.price.type === "from" ? "FROM" : "INDIVIDUAL",
        priceAmount: s.price.amount ?? null,
        priceUnit: s.price.unit ? (s.price.unit.toUpperCase() as "HOUR" | "PROJECT" | "TRACK") : null,
        priceDraft: true,
        bookingMode: mode[s.bookingMode],
        popular: Boolean(s.popular),
        sortOrder: i * 10,
      },
    });
    created++;
  }

  // Site settings: name only. Contacts stay empty until the owner fills them in.
  await db.siteSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1, siteName: process.env.NEXT_PUBLIC_SITE_NAME ?? "EchoRoom" } });

  // FAQ: only when the table is empty (the owner may have edited or removed items).
  let faq = 0;
  if ((await db.faqItem.count()) === 0) {
    await db.faqItem.createMany({ data: seedFaq.map((f, i) => ({ question: f.question, answer: f.answer, sortOrder: i * 10 })) });
    faq = seedFaq.length;
  }
  // Testimonials: never seeded — only real reviews with the author's consent.

  // Equipment: only what the owner named, and only into an empty list.
  let equipment = 0;
  if ((await db.equipmentGroup.count()) === 0) {
    for (const [i, g] of seedEquipment.entries()) {
      await db.equipmentGroup.create({ data: { title: g.title, sortOrder: i * 10, items: { create: g.items.map((name, k) => ({ name, sortOrder: k })) } } });
      equipment += g.items.length;
    }
  }
  console.log(`Equipment items created: ${equipment}.`);

  console.log(`FAQ items created: ${faq}.`);
  console.log(`Seed done: schedule defaults (not confirmed by owner), ${created} new services (prices marked preliminary), site settings.`);
}

// Run directly (`prisma db seed`); scripts/prepare-db.ts imports seed() instead.
if (process.argv[1]?.endsWith("seed.ts")) seed().finally(() => db.$disconnect());
