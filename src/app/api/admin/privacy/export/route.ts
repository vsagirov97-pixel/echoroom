import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { exportDataFor } from "@/lib/server/privacy";

/** GET /api/admin/privacy/export?request=<id> — JSON file with everything stored for that email. Owner/admin only. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || user.role === "EDITOR") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("request") ?? "";
  const r = await db.dataRequest.findUnique({ where: { id } });
  if (!r || r.status === "UNVERIFIED") return NextResponse.json({ error: "not_found" }, { status: 404 });
  const data = await exportDataFor(r.email);
  await db.auditLog.create({ data: { userId: user.id, action: "privacy.export", entity: "DataRequest", entityId: r.id } });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="echoroom-data-${r.id}.json"`,
      "cache-control": "no-store",
    },
  });
}
