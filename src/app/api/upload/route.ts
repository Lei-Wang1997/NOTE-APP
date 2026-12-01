import { NextRequest, NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { config } from "@/lib/config";
import * as storage from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * POST /api/upload  multipart: dir=<folder>, files=<File>...
 * Saves files into <dir>, auto-renames on collision. Returns saved paths.
 */
export const POST = guarded(async (req: NextRequest) => {
  const form = await req.formData();
  const dir = storage.safeRel(String(form.get("dir") || ""));
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) throw new Error("Invalid request: no files");
  const saved: string[] = [];
  for (const f of files) {
    if (f.size > config.maxUploadBytes) throw new Error(`File too large: ${f.name}`);
    const safeName = f.name.replace(/[\\/:*?"<>|]/g, "_");
    let rel = dir ? `${dir}/${safeName}` : safeName;
    let n = 1;
    while (await storage.exists(rel)) {
      const i = safeName.lastIndexOf(".");
      const stem = i > 0 ? safeName.slice(0, i) : safeName;
      const ext = i > 0 ? safeName.slice(i) : "";
      rel = `${dir ? dir + "/" : ""}${stem}-${n++}${ext}`;
    }
    await storage.writeBinary(rel, Buffer.from(await f.arrayBuffer()));
    saved.push(rel);
  }
  return NextResponse.json({ ok: true, saved });
});
