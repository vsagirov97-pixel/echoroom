import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/server/auth";
import { authUrl, googleConfigured } from "@/lib/server/google-calendar";
import { randomToken } from "@/lib/server/crypto";

/** GET /api/admin/google/connect — owner only: start Google OAuth (state cookie against CSRF). */
export async function GET(req: Request) {
  const user = await currentUser();
  const back = new URL("/admin/integrations", req.url);
  if (!user || user.role !== "OWNER") return NextResponse.redirect(new URL("/admin?error=forbidden", req.url));
  if (!googleConfigured()) {
    back.searchParams.set("google", "not_configured");
    return NextResponse.redirect(back);
  }
  const state = randomToken(24);
  (await cookies()).set("er_gstate", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES, path: "/api/admin/google", maxAge: 600 });
  return NextResponse.redirect(authUrl(state));
}
