import { NextRequest, NextResponse } from "next/server";
import { guarded } from "@/lib/api";
import { config } from "@/lib/config";
import * as storage from "@/lib/storage";
import { autoCommit } from "@/lib/git";

export const dynamic = "force-dynamic";

/**
 * POST /api/import  multipart:
 *   target=<folder to import into, "" = root>
 *   overwrite=0|1
 *   files=<File>...            (one or more)
 *   paths=<relative path>...   (same order as files; from webkitRelativePath)
 *   last=1                     (on the final batch, triggers a single git commit)
 * The browser sends the folder in batches so large folders work.
 */
export const POST = guarded(async (req: NextRequest) => {
  const form = await req.formData();
  const target = storage.safeRel(String(form.get("target") || ""));
  const overwrite = form.get("overwrite") === "1";
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  const paths = form.getAll("paths").map(String);
  if (files.length !== paths.length) throw new Error("Invalid request: files/paths mismatch");

  let written = 0;
  let ignored = 0;
  let exists = 0;
  let tooLarge = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (f.size > config.maxUploadBytes) {
      tooLarge++;
      continue;
    }
    // Drop ignored folders (.git, node_modules) anywhere in the path.
    const parts = paths[i].replace(/\\/g, "/").split("/").filter(Boolean);
    if (parts.some((s) => s === ".git" || s === "node_modules")) {
      ignored++;
      continue;
    }
    const rel = storage.safeRel([target, ...parts].filter(Boolean).join("/"));
    if (!overwrite && (await storage.exists(rel))) {
      exists++;
      continue;
    }
    await storage.writeBinary(rel, Buffer.from(await f.arrayBuffer()), false);
    written++;
  }
  if (form.get("last") === "1") await autoCommit(`import folder into ${target || "/"}`);
  return NextResponse.json({ ok: true, written, ignored, exists, tooLarge });
});
