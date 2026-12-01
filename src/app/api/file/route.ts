import { NextRequest, NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import * as storage from "@/lib/storage";

export const dynamic = "force-dynamic";

/** GET /api/file?path=a/b.txt  -> { path, content, mtime, kind } */
export const GET = guarded(async (req: NextRequest) => {
  const p = storage.safeRel(req.nextUrl.searchParams.get("path") || "");
  const st = await storage.stat(p);
  if (st.isDirectory()) return NextResponse.json({ error: "Is a directory" }, { status: 400 });
  const kind = storage.isImage(p) ? "image" : storage.isText(p) ? "text" : "binary";
  const content = kind === "text" ? await storage.readText(p) : null;
  return NextResponse.json({ path: p, kind, size: st.size, mtime: st.mtimeMs, content });
});

/** PUT /api/file { path, content, mtime? } -> save text. Rejects if file changed since mtime. */
export const PUT = guarded(async (req: NextRequest) => {
  const { path, content, mtime } = (await req.json()) as { path: string; content: string; mtime?: number };
  const p = storage.safeRel(path);
  if (!p) throw new Error("Invalid path");
  if (mtime && (await storage.exists(p))) {
    const st = await storage.stat(p);
    if (Math.abs(st.mtimeMs - mtime) > 1) {
      return NextResponse.json({ error: "File đã bị sửa ở nơi khác, tải lại trước khi lưu" }, { status: 409 });
    }
  }
  await storage.writeText(p, content ?? "");
  const st = await storage.stat(p);
  return NextResponse.json({ ok: true, mtime: st.mtimeMs });
});

/** POST /api/file { path, type: "file"|"dir" } -> create */
export const POST = guarded(async (req: NextRequest) => {
  const { path, type } = (await req.json()) as { path: string; type: "file" | "dir" };
  const p = storage.safeRel(path);
  if (!p) throw new Error("Invalid path");
  if (await storage.exists(p)) throw new Error("Target already exists");
  if (type === "dir") await storage.mkdir(p);
  else await storage.writeText(p, "");
  return NextResponse.json({ ok: true, path: p });
});

/** PATCH /api/file { from, to } -> rename / move */
export const PATCH = guarded(async (req: NextRequest) => {
  const { from, to } = (await req.json()) as { from: string; to: string };
  await storage.rename(from, to);
  return NextResponse.json({ ok: true, path: storage.safeRel(to) });
});

/** DELETE /api/file?path= */
export const DELETE = guarded(async (req: NextRequest) => {
  await storage.remove(req.nextUrl.searchParams.get("path") || "");
  return NextResponse.json({ ok: true });
});
