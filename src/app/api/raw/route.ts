import { NextRequest, NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import * as storage from "@/lib/storage";

export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  svg: "image/svg+xml", avif: "image/avif", bmp: "image/bmp", ico: "image/x-icon",
  pdf: "application/pdf", txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8",
  html: "text/plain; charset=utf-8", json: "application/json",
};

/** GET /api/raw?path=... -> file bytes (images, pdf, downloads) */
export const GET = guarded(async (req: NextRequest) => {
  const p = storage.safeRel(req.nextUrl.searchParams.get("path") || "");
  const download = req.nextUrl.searchParams.get("download") === "1";
  const st = await storage.stat(p);
  if (st.isDirectory()) return NextResponse.json({ error: "Is a directory" }, { status: 400 });
  const data = await storage.readBinary(p);
  const ext = storage.extOf(p);
  const headers: Record<string, string> = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Length": String(data.byteLength),
    "Cache-Control": "private, max-age=60",
  };
  if (download || !(MIME[ext] || "").startsWith("image/")) {
    headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(p.split("/").pop() || "file")}`;
  }
  return new NextResponse(new Uint8Array(data), { headers });
});
