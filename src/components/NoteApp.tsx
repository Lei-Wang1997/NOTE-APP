"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download, FilePlus, FolderInput, FolderPlus, ImagePlus, LogOut, Menu, Pencil, RefreshCw, Search, Trash2, X, Zap,
} from "lucide-react";
import Tree, { useExpanded } from "./Tree";
import Editor from "./Editor";
import ImportDialog from "./ImportDialog";
import { api, fmtSize, parentOf, rawUrl, type FileData, type SearchHit, type TreeNode } from "@/lib/client";

export default function NoteApp({ user }: { user: string }) {
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedDir, setSelectedDir] = useState("");
  const [file, setFile] = useState<FileData | null>(null);
  const [dirty, setDirty] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [expanded, setExpanded] = useExpanded();
  const [showImport, setShowImport] = useState(false);
  const [quick, setQuick] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      setTree(await api.tree());
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    api.tree().then(setTree).catch((e) => setErr((e as Error).message));
  }, []);

  // Open file from URL hash (#path) and keep hash in sync
  useEffect(() => {
    const p = decodeURIComponent(window.location.hash.slice(1));
    if (p) void open(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(path: string) {
    if (dirty && !confirm("File hiện tại chưa lưu. Bỏ thay đổi?")) return;
    try {
      const f = await api.file(path);
      setFile(f);
      setSelected(path);
      setSelectedDir(parentOf(path));
      setDirty(false);
      window.location.hash = encodeURIComponent(path);
      setSidebar(false);
      // expand parents
      const n = new Set(expanded);
      let d = parentOf(path);
      while (d) {
        n.add(d);
        d = parentOf(d);
      }
      setExpanded(n);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  function onSelect(node: TreeNode) {
    if (node.type === "dir") {
      setSelectedDir(node.path);
      if (file) return;
      setSelected(null);
    } else void open(node.path);
  }

  async function run(fn: () => Promise<unknown>) {
    setErr(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const newFile = () => {
    const name = prompt(`Tên file mới trong /${selectedDir}`, "note.txt");
    if (!name) return;
    const p = [selectedDir, name].filter(Boolean).join("/");
    void run(async () => {
      await api.create(p, "file");
      await open(p);
    });
  };
  const newFolder = () => {
    const name = prompt(`Tên folder mới trong /${selectedDir}`);
    if (!name) return;
    void run(() => api.create([selectedDir, name].filter(Boolean).join("/"), "dir"));
  };
  const renameSel = () => {
    const target = selected ?? selectedDir;
    if (!target) return;
    const to = prompt("Đổi tên / di chuyển (đường dẫn tương đối)", target);
    if (!to || to === target) return;
    void run(async () => {
      const r = await api.rename(target, to);
      if (selected) await open(r.path);
      else setSelectedDir(r.path);
    });
  };
  const deleteSel = () => {
    const target = selected ?? selectedDir;
    if (!target || !confirm(`Xóa "${target}"?`)) return;
    void run(async () => {
      await api.remove(target);
      if (selected) {
        setFile(null);
        setSelected(null);
        window.location.hash = "";
      } else setSelectedDir(parentOf(target));
    });
  };
  const uploadFiles = (list: FileList | null) => {
    if (!list?.length) return;
    void run(() => api.upload(selectedDir, Array.from(list)));
  };
  const downloadZip = () => {
    const a = document.createElement("a");
    a.href = `/api/download?path=${encodeURIComponent(selectedDir)}`;
    a.click();
  };
  const logout = async () => {
    await api.logout();
    window.location.href = "/login";
  };

  useEffect(() => {
    const short = q.trim().length < 2;
    const t = setTimeout(
      () => (short ? setHits(null) : api.search(q).then((r) => setHits(r.hits)).catch(() => {})),
      short ? 0 : 300,
    );
    return () => clearTimeout(t);
  }, [q]);

  const Sidebar = (
    <aside className="flex h-full w-72 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-1 border-b border-slate-200 p-2 dark:border-slate-800">
        <div className="flex flex-1 items-center gap-1 rounded-md bg-slate-100 px-2 dark:bg-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm kiếm..."
            className="w-full bg-transparent py-1.5 text-sm outline-none"
          />
          {q && (
            <button onClick={() => setQ("")}>
              <X className="h-3.5 w-3.5 text-slate-400" />
            </button>
          )}
        </div>
        <button onClick={() => setSidebar(false)} className="rounded p-1 hover:bg-slate-100 md:hidden dark:hover:bg-slate-800">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 px-1 py-1 dark:border-slate-800">
        <Tool title="File mới" onClick={newFile}><FilePlus className="h-4 w-4" /></Tool>
        <Tool title="Folder mới" onClick={newFolder}><FolderPlus className="h-4 w-4" /></Tool>
        <Tool title="Upload ảnh / file" onClick={() => uploadRef.current?.click()}><ImagePlus className="h-4 w-4" /></Tool>
        <Tool title="Import folder" onClick={() => setShowImport(true)}><FolderInput className="h-4 w-4" /></Tool>
        <Tool title="Đổi tên / di chuyển" onClick={renameSel} disabled={!selected && !selectedDir}><Pencil className="h-4 w-4" /></Tool>
        <Tool title="Xóa" onClick={deleteSel} disabled={!selected && !selectedDir}><Trash2 className="h-4 w-4 text-red-500" /></Tool>
        <Tool title={`Tải về dạng zip: /${selectedDir}`} onClick={downloadZip}><Download className="h-4 w-4" /></Tool>
        <Tool title="Tải lại cây" onClick={refresh}><RefreshCw className="h-4 w-4" /></Tool>
        <input ref={uploadRef} type="file" multiple className="hidden" onChange={(e) => { uploadFiles(e.target.files); e.target.value = ""; }} />
      </div>
      <div className="truncate px-2 py-1 text-[11px] text-slate-400" title={selectedDir}>
        /{selectedDir}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-1">
        {hits ? (
          <div className="space-y-0.5">
            {hits.length === 0 && <p className="p-2 text-sm text-slate-400">Không có kết quả</p>}
            {hits.map((h, i) => (
              <button
                key={i}
                onClick={() => void open(h.path)}
                className="block w-full rounded px-2 py-1 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <div className="truncate font-medium text-indigo-700 dark:text-indigo-300">
                  {h.path}
                  {h.line ? `:${h.line}` : ""}
                </div>
                <div className="truncate text-slate-500">{h.text}</div>
              </button>
            ))}
          </div>
        ) : tree ? (
          <Tree root={tree} selected={selected} selectedDir={selectedDir} onSelect={onSelect} expanded={expanded} setExpanded={setExpanded} />
        ) : (
          <p className="p-3 text-sm text-slate-400">Đang tải...</p>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 px-3 py-2 text-xs text-slate-500 dark:border-slate-800">
        <span className="truncate">{user}</span>
        <button onClick={logout} className="flex items-center gap-1 hover:text-red-600" title="Đăng xuất">
          <LogOut className="h-3.5 w-3.5" /> Thoát
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-full">
      <div className="hidden md:block">{Sidebar}</div>
      {sidebar && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          {Sidebar}
          <div className="flex-1 bg-black/40" onClick={() => setSidebar(false)} />
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-2 py-1.5 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <button onClick={() => setSidebar(true)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Menu className="h-5 w-5" />
          </button>
          <span className="truncate text-sm font-medium">{selected?.split("/").pop() || "My Notes"}</span>
        </div>

        {err && (
          <div className="flex items-center justify-between bg-red-50 px-3 py-1.5 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
            {err}
            <button onClick={() => setErr(null)}><X className="h-4 w-4" /></button>
          </div>
        )}

        <div className="min-h-0 flex-1">
          {!file ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-400">
              <p>Chọn một file bên trái, hoặc</p>
              <div className="flex flex-wrap justify-center gap-2 text-sm">
                <button onClick={newFile} className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">Tạo file mới</button>
                <button onClick={() => setShowImport(true)} className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">Import folder</button>
              </div>
            </div>
          ) : file.kind === "text" ? (
            <Editor
              key={file.path}
              file={file}
              onDirty={setDirty}
              onSaved={(mtime, content) => setFile((f) => (f ? { ...f, mtime, content } : f))}
              onUploaded={refresh}
            />
          ) : file.kind === "image" ? (
            <div className="flex h-full flex-col">
              <div className="border-b border-slate-200 px-3 py-1.5 text-xs text-slate-500 dark:border-slate-800">
                {file.path} · {fmtSize(file.size)}
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={rawUrl(file.path)} alt={file.path} className="max-h-full max-w-full rounded shadow" />
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-500">
              <p>{file.path} · {fmtSize(file.size)}</p>
              <a href={rawUrl(file.path) + "&download=1"} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white">Tải xuống</a>
            </div>
          )}
        </div>
      </main>

      {/* Quick note FAB */}
      <button
        onClick={() => setQuick("")}
        className="fixed right-4 bottom-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-white shadow-lg hover:bg-amber-600"
        title="Note nhanh vào inbox.txt"
      >
        <Zap className="h-6 w-6" />
      </button>
      {quick !== null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setQuick(null)}>
          <div className="w-full max-w-lg rounded-xl bg-white p-4 shadow-xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-2 flex items-center gap-2 font-semibold"><Zap className="h-4 w-4 text-amber-500" /> Note nhanh → inbox.txt</h2>
            <textarea
              autoFocus
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              rows={5}
              className="w-full rounded-lg border border-slate-300 p-2 text-sm outline-none focus:ring-2 focus:ring-amber-400 dark:border-slate-700 dark:bg-slate-950"
              placeholder="Gõ gì đó rồi Ctrl+Enter..."
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") void saveQuick();
              }}
            />
            <div className="mt-2 flex justify-end gap-2">
              <button onClick={() => setQuick(null)} className="rounded-lg px-3 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">Hủy</button>
              <button onClick={saveQuick} disabled={!quick.trim()} className="rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50">Lưu</button>
            </div>
          </div>
        </div>
      )}

      {showImport && (
        <ImportDialog
          target={selectedDir}
          onClose={() => setShowImport(false)}
          onDone={() => void refresh()}
        />
      )}
    </div>
  );

  async function saveQuick() {
    if (!quick?.trim()) return;
    await run(async () => {
      const r = await api.quick(quick);
      setQuick(null);
      if (selected === r.path) await open(r.path);
    });
  }
}

function Tool({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  );
}
