import { NextRequest, NextResponse } from "next/server";
import { createSessionValue, secretsMatch, sessionCookieName, sessionTtlSeconds } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!password || !sessionSecret || sessionSecret.length < 32) {
    return NextResponse.json({ error: "Dashboard authentication is not configured." }, { status: 500 });
  }

  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.password || !secretsMatch(body.password, password)) {
    return NextResponse.json({ error: "Password tidak sesuai." }, { status: 401 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(sessionCookieName, createSessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionTtlSeconds,
  });
  return response;
}
