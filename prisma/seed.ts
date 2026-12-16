/**
 * Seed: only technical defaults, never invented business data.
 * - ScheduleSettings: default hours so booking works; flagged `confirmedByOwner: false`
 *   until the owner saves real opening hours in the admin panel.
 * No admin user is created here — use `npm run admin:create` (no default passwords).
 */
import { db } from "../scripts/db";
import { defaultSchedule } from "../src/content/schedule";

async function main() {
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
  console.log("Seed done: schedule defaults (not confirmed by owner).");
}

main().finally(() => db.$disconnect());
