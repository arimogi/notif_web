import { NextRequest, NextResponse } from "next/server";
import { hasDashboardSession } from "@/lib/auth";
import { ensureSchema, sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  if (!(await hasDashboardSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureSchema();
    const rows = await sql`
      SELECT id, message, ip_address, created_at, COUNT(*) OVER()::int AS total
      FROM notifications
      ORDER BY created_at DESC, id DESC
      LIMIT 50
    `;
    const total = Number(rows[0]?.total ?? 0);
    const notifications = rows.map((row) => ({
      id: row.id,
      message: row.message,
      ip_address: row.ip_address,
      created_at: row.created_at,
    }));
    return NextResponse.json(
      { notifications, total },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Notification fetch failed:", error);
    return NextResponse.json({ error: "Unable to load notifications." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await hasDashboardSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid notification ID." }, { status: 400 });
      await sql`DELETE FROM notifications WHERE id = ${id}`;
    } else {
      await sql`DELETE FROM notifications`;
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Notification delete failed:", error);
    return NextResponse.json({ error: "Unable to delete notification(s)." }, { status: 500 });
  }
}
