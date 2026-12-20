import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/server/auth";
import { connectWithCode } from "@/lib/server/google-calendar";
import { db } from "@/lib/server/db";
import { safeEqual } from "@/lib/server/crypto";

/** GET /api/admin/google/callback — Google redirects here after the owner allowed access. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = new URL("/admin/integrations", req.url);
  const user = await currentUser();
  if (!user || user.role !== "OWNER") return NextResponse.redirect(new URL("/admin?error=forbidden", req.url));
  const jar = await cookies();
  const expected = jar.get("er_gstate")?.value ?? "";
  jar.delete("er_gstate");
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  if (!code || !expected || !safeEqual(state, expected)) {
    back.searchParams.set("google", url.searchParams.get("error") === "access_denied" ? "denied" : "error");
    return NextResponse.redirect(back);
  }
  try {
    await connectWithCode(code);
    await db.auditLog.create({ data: { userId: user.id, action: "google.connect", entity: "Integration", entityId: "google" } });
    back.searchParams.set("google", "connected");
  } catch (e) {
    console.error("[google-calendar] connect", e);
    back.searchParams.set("google", "error");
  }
  return NextResponse.redirect(back);
}
