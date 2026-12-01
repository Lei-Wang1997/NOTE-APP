"use client";

import type { TreeNode, SearchHit } from "./storage";
export type { TreeNode, SearchHit };

export type FileData = {
  path: string;
  kind: "text" | "image" | "binary";
  size: number;
  mtime: number;
  content: string | null;
};

async function j<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("unauthorized");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || res.statusText);
  return body as T;
}

export const api = {
  tree: () => fetch("/api/tree", { cache: "no-store" }).then((r) => j<TreeNode>(r)),
  file: (path: string) =>
    fetch(`/api/file?path=${encodeURIComponent(path)}`, { cache: "no-store" }).then((r) => j<FileData>(r)),
  save: (path: string, content: string, mtime?: number) =>
    fetch("/api/file", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, content, mtime }),
    }).then((r) => j<{ ok: true; mtime: number }>(r)),
  create: (path: string, type: "file" | "dir") =>
    fetch("/api/file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, type }),
    }).then((r) => j<{ ok: true; path: string }>(r)),
  rename: (from: string, to: string) =>
    fetch("/api/file", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from, to }),
    }).then((r) => j<{ ok: true; path: string }>(r)),
  remove: (path: string) =>
    fetch(`/api/file?path=${encodeURIComponent(path)}`, { method: "DELETE" }).then((r) => j<{ ok: true }>(r)),
  upload: (dir: string, files: File[]) => {
    const fd = new FormData();
    fd.set("dir", dir);
    files.forEach((f) => fd.append("files", f));
    return fetch("/api/upload", { method: "POST", body: fd }).then((r) => j<{ ok: true; saved: string[] }>(r));
  },
  search: (q: string) =>
    fetch(`/api/search?q=${encodeURIComponent(q)}`, { cache: "no-store" }).then((r) => j<{ hits: SearchHit[] }>(r)),
  quick: (text: string) =>
    fetch("/api/quick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }).then((r) => j<{ ok: true; path: string }>(r)),
  logout: () => fetch("/api/auth/logout", { method: "POST" }),
};

export const rawUrl = (path: string) => `/api/raw?path=${encodeURIComponent(path)}`;

export function parentOf(p: string) {
  const i = p.lastIndexOf("/");
  return i < 0 ? "" : p.slice(0, i);
}
export function extOf(p: string) {
  const base = p.split("/").pop() || "";
  const i = base.lastIndexOf(".");
  return i <= 0 ? "" : base.slice(i + 1).toLowerCase();
}
export function fmtSize(n?: number) {
  if (n == null) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
