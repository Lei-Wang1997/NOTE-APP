import { NextRequest } from "next/server";
import { Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { guarded } from "@/lib/api";
import * as storage from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * GET /api/download?path=<folder>  -> streams a .zip of that folder ("" = whole vault).
 * .git and node_modules are left out.
 */
export const GET = guarded(async (req: NextRequest) => {
  const p = storage.safeRel(req.nextUrl.searchParams.get("path") || "");
  const st = await storage.stat(p);
  if (!st.isDirectory()) throw new Error("Invalid path: not a folder");

  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.glob("**/*", {
    cwd: storage.abs(p),
    dot: true,
    ignore: [".git/**", "**/.git/**", "**/node_modules/**"],
  });
  archive.on("error", (e) => console.error("[zip]", e.message));
  void archive.finalize();

  const stamp = new Date().toISOString().slice(0, 10);
  const base = p ? p.split("/").pop() : "notes";
  const filename = `${base}-${stamp}.zip`;
  return new Response(Readable.toWeb(archive) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
});
