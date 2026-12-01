"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, File, FileImage, FileText, Folder, FolderOpen } from "lucide-react";
import { extOf, type TreeNode } from "@/lib/client";

const IMG = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp"]);

function Icon({ node, open }: { node: TreeNode; open: boolean }) {
  if (node.type === "dir") return open ? <FolderOpen className="h-4 w-4 text-amber-500" /> : <Folder className="h-4 w-4 text-amber-500" />;
  const ext = extOf(node.path);
  if (IMG.has(ext)) return <FileImage className="h-4 w-4 text-pink-500" />;
  if (ext === "txt" || ext === "md") return <FileText className="h-4 w-4 text-slate-400" />;
  return <File className="h-4 w-4 text-slate-400" />;
}

export default function Tree({
  root,
  selected,
  selectedDir,
  onSelect,
  expanded,
  setExpanded,
}: {
  root: TreeNode;
  selected: string | null;
  selectedDir: string;
  onSelect: (node: TreeNode) => void;
  expanded: Set<string>;
  setExpanded: (s: Set<string>) => void;
}) {
  function toggle(p: string) {
    const n = new Set(expanded);
    if (n.has(p)) n.delete(p);
    else n.add(p);
    setExpanded(n);
  }

  function Row({ node, depth }: { node: TreeNode; depth: number }) {
    const isDir = node.type === "dir";
    const open = isDir && expanded.has(node.path);
    const active = isDir ? selectedDir === node.path && selected === null : selected === node.path;
    return (
      <div>
        <button
          onClick={() => {
            onSelect(node);
            if (isDir) toggle(node.path);
          }}
          className={`group flex w-full items-center gap-1 rounded px-1 py-1 text-left text-sm hover:bg-slate-200/60 dark:hover:bg-slate-800 ${
            active ? "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100" : ""
          }`}
          style={{ paddingLeft: depth * 12 + 4 }}
          title={node.path}
        >
          {isDir ? (
            open ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          <Icon node={node} open={open} />
          <span className="truncate">{node.name}</span>
        </button>
        {open && node.children?.map((c) => <Row key={c.path} node={c} depth={depth + 1} />)}
      </div>
    );
  }

  return (
    <div className="select-none">
      {root.children?.length ? (
        root.children.map((c) => <Row key={c.path} node={c} depth={0} />)
      ) : (
        <p className="p-3 text-sm text-slate-400">Chưa có file nào. Dùng nút Import để nhập folder.</p>
      )}
    </div>
  );
}

export function useExpanded() {
  const [expanded, setExpandedState] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      return new Set(JSON.parse(localStorage.getItem("expanded") || "[]"));
    } catch {
      return new Set();
    }
  });
  const setExpanded = (s: Set<string>) => {
    setExpandedState(s);
    try {
      localStorage.setItem("expanded", JSON.stringify([...s]));
    } catch {}
  };
  return [expanded, setExpanded] as const;
}
