import { NextRequest, NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { appendText, exists } from "@/lib/storage";

export const dynamic = "force-dynamic";

const INBOX = "inbox.txt";

/** POST /api/quick { text } -> append a timestamped note to inbox.txt */
export const POST = guarded(async (req: NextRequest) => {
  const { text } = (await req.json()) as { text?: string };
  if (!text?.trim()) throw new Error("Invalid request: empty");
  const now = new Date();
  const stamp = now.toLocaleString("vi-VN", { hour12: false });
  const prefix = (await exists(INBOX)) ? "\n" : "";
  await appendText(INBOX, `${prefix}---------------- ${stamp}\n${text.trim()}\n`);
  return NextResponse.json({ ok: true, path: INBOX });
});
