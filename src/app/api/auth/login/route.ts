import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clearFailures, createSession, recordFailure, verifyPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "Sai quá nhiều lần, thử lại sau 15 phút" }, { status: 429 });
  }
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || !(await verifyPassword(password))) {
    recordFailure(ip);
    return NextResponse.json({ error: "Mật khẩu không đúng" }, { status: 401 });
  }
  clearFailures(ip);
  await createSession({ sub: "owner", method: "password" });
  return NextResponse.json({ ok: true });
}
