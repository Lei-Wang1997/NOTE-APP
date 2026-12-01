/**
 * Storage layer. Everything that touches files goes through here so that a
 * different backend (e.g. Firebase Storage) can be swapped in by implementing
 * the same functions.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { autoCommit } from "./git";

export type TreeNode = {
  name: string;
  path: string; // posix relative path, "" for root
  type: "dir" | "file";
  size?: number;
  mtime?: number;
  children?: TreeNode[];
};

const IGNORED = new Set([".git", "node_modules", ".DS_Store", "Thumbs.db"]);

export const TEXT_EXT = new Set([
  "txt", "md", "markdown", "js", "jsx", "ts", "tsx", "json", "html", "htm", "css", "scss",
  "vue", "java", "py", "sh", "bat", "ps1", "yml", "yaml", "xml", "sql", "env", "gitignore",
  "csv", "log", "ini", "toml", "properties", "",
]);
export const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp", "ico"]);

export function extOf(p: string) {
  const base = path.posix.basename(p);
  const i = base.lastIndexOf(".");
  return i <= 0 ? "" : base.slice(i + 1).toLowerCase();
}
export function isText(p: string) {
  return TEXT_EXT.has(extOf(p));
}
export function isImage(p: string) {
  return IMAGE_EXT.has(extOf(p));
}

/** Normalise and validate a user-supplied relative path. Throws on traversal. */
export function safeRel(rel: string): string {
  const norm = path.posix
    .normalize((rel || "").replace(/\\/g, "/"))
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  if (norm === ".") return "";
  if (norm.startsWith("..") || norm.split("/").some((s) => s === ".." || s === ".git")) {
    throw new Error("Invalid path");
  }
  return norm;
}
export function abs(rel: string) {
  const r = safeRel(rel);
  const full = path.resolve(config.dataDir, r);
  if (full !== config.dataDir && !full.startsWith(config.dataDir + path.sep)) {
    throw new Error("Invalid path");
  }
  return full;
}

export async function ensureDataDir() {
  await fs.mkdir(config.dataDir, { recursive: true });
}

export async function tree(rel = ""): Promise<TreeNode> {
  await ensureDataDir();
  const r = safeRel(rel);
  const full = abs(r);
  const st = await fs.stat(full);
  const node: TreeNode = {
    name: r ? path.posix.basename(r) : "",
    path: r,
    type: st.isDirectory() ? "dir" : "file",
  };
  if (!st.isDirectory()) {
    node.size = st.size;
    node.mtime = st.mtimeMs;
    return node;
  }
  const entries = await fs.readdir(full, { withFileTypes: true });
  const children: TreeNode[] = [];
  for (const e of entries) {
    if (IGNORED.has(e.name)) continue;
    const childRel = r ? `${r}/${e.name}` : e.name;
    if (e.isDirectory()) children.push(await tree(childRel));
    else {
      const s = await fs.stat(path.join(full, e.name));
      children.push({ name: e.name, path: childRel, type: "file", size: s.size, mtime: s.mtimeMs });
    }
  }
  children.sort((a, b) =>
    a.type !== b.type ? (a.type === "dir" ? -1 : 1) : a.name.localeCompare(b.name),
  );
  node.children = children;
  return node;
}

export async function readText(rel: string) {
  return fs.readFile(abs(rel), "utf8");
}
export async function readBinary(rel: string) {
  return fs.readFile(abs(rel));
}
export async function stat(rel: string) {
  return fs.stat(abs(rel));
}
export async function exists(rel: string) {
  try {
    await fs.access(abs(rel));
    return true;
  } catch {
    return false;
  }
}

export async function writeText(rel: string, content: string) {
  const full = abs(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
  await autoCommit(`update ${safeRel(rel)}`);
}
export async function writeBinary(rel: string, data: Buffer | Uint8Array, commit = true) {
  const full = abs(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  if (commit) await autoCommit(`add ${safeRel(rel)}`);
}
export async function appendText(rel: string, content: string) {
  const full = abs(rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.appendFile(full, content, "utf8");
  await autoCommit(`append ${safeRel(rel)}`);
}
export async function mkdir(rel: string) {
  await fs.mkdir(abs(rel), { recursive: true });
}
export async function remove(rel: string) {
  const r = safeRel(rel);
  if (!r) throw new Error("Cannot delete root");
  await fs.rm(abs(r), { recursive: true, force: true });
  await autoCommit(`delete ${r}`);
}
export async function rename(from: string, to: string) {
  const f = safeRel(from);
  const t = safeRel(to);
  if (!f || !t) throw new Error("Invalid path");
  if (await exists(t)) throw new Error("Target already exists");
  await fs.mkdir(path.dirname(abs(t)), { recursive: true });
  await fs.rename(abs(f), abs(t));
  await autoCommit(`rename ${f} -> ${t}`);
}

export type SearchHit = { path: string; line: number; text: string };
export async function search(query: string, limit = 200): Promise<SearchHit[]> {
  const q = query.toLowerCase();
  const hits: SearchHit[] = [];
  async function walk(node: TreeNode) {
    if (hits.length >= limit) return;
    if (node.type === "dir") {
      for (const c of node.children || []) await walk(c);
      return;
    }
    if (node.name.toLowerCase().includes(q)) hits.push({ path: node.path, line: 0, text: node.name });
    if (!isText(node.path) || (node.size || 0) > 2 * 1024 * 1024) return;
    const content = await readText(node.path);
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length && hits.length < limit; i++) {
      if (lines[i].toLowerCase().includes(q)) {
        hits.push({ path: node.path, line: i + 1, text: lines[i].trim().slice(0, 200) });
      }
    }
  }
  await walk(await tree());
  return hits;
}
