import { NextRequest, NextResponse } from "next/server";
import { secretsMatch } from "@/lib/auth";
import { sql, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getClientIp(request: NextRequest) {
  // On managed hosting, these headers are supplied by the platform proxy.
  // For self-hosting, configure a trusted reverse proxy before relying on them.
  const forwarded = request.headers.get("x-forwarded-for");
  const candidate = forwarded?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || null;

  if (!candidate) return null;
  // Keep only a plausible IPv4/IPv6 string; never store an arbitrary header value.
  if (candidate.length > 45 || !/^[0-9a-fA-F:.]+$/.test(candidate)) return null;
  return candidate;
}

export async function GET(request: NextRequest) {
  const expectedToken = process.env.NOTIFICATION_API_TOKEN;
  const suppliedToken = request.headers.get("x-api-token")
    || request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!expectedToken || expectedToken.length < 24) {
    return NextResponse.json(
      { success: false, error: "Server notification token is not configured correctly." },
      { status: 500 }
    );
  }

  if (!suppliedToken || !secretsMatch(suppliedToken, expectedToken)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const message = request.nextUrl.searchParams.get("kirim_pesan")?.trim();
  if (!message) {
    return NextResponse.json({ success: false, error: "Parameter kirim_pesan wajib diisi." }, { status: 400 });
  }
  if (message.length > 2000) {
    return NextResponse.json({ success: false, error: "Pesan maksimal 2.000 karakter." }, { status: 413 });
  }

  try {
    await ensureSchema();
    const ip = getClientIp(request);
    const rows = await sql`
      INSERT INTO notifications (message, ip_address)
      VALUES (${message}, ${ip})
      RETURNING id, message, ip_address, created_at
    `;
    return NextResponse.json(
      { success: true, message: "Notification received", notification: rows[0] },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Notification insert failed:", error);
    return NextResponse.json({ success: false, error: "Unable to store notification." }, { status: 500 });
  }
}
