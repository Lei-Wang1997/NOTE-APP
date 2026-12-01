"use client";

import { useRef, useState } from "react";
import { FolderInput, X } from "lucide-react";

const BATCH_BYTES = 8 * 1024 * 1024;
const BATCH_FILES = 50;

/** Import an entire local folder (webkitdirectory) into `target`, in batches. */
export default function ImportDialog({ target, onClose, onDone }: { target: string; onClose: () => void; onDone: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [overwrite, setOverwrite] = useState(false);
  const [stripRoot, setStripRoot] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [stats, setStats] = useState({ written: 0, ignored: 0, exists: 0, tooLarge: 0 });
  const [status, setStatus] = useState<"idle" | "running" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const rootName = files[0]?.webkitRelativePath.split("/")[0] || "";
  const totalBytes = files.reduce((a, f) => a + f.size, 0);

  async function start() {
    if (status === "running") return;
    setError(null);
    setStatus("running");
    const batches: File[][] = [];
    let cur: File[] = [];
    let curBytes = 0;
    for (const f of files) {
      if (cur.length >= BATCH_FILES || (curBytes + f.size > BATCH_BYTES && cur.length > 0)) {
        batches.push(cur);
        cur = [];
        curBytes = 0;
      }
      cur.push(f);
      curBytes += f.size;
    }
    if (cur.length) batches.push(cur);

    const acc = { written: 0, ignored: 0, exists: 0, tooLarge: 0 };
    let done = 0;
    setStats(acc);
    setProgress({ done: 0, total: files.length });
    try {
      for (let i = 0; i < batches.length; i++) {
        const fd = new FormData();
        fd.set("target", target);
        fd.set("overwrite", overwrite ? "1" : "0");
        if (i === batches.length - 1) fd.set("last", "1");
        for (const f of batches[i]) {
          fd.append("files", f);
          const rel = f.webkitRelativePath || f.name;
          fd.append("paths", stripRoot ? rel.split("/").slice(1).join("/") : rel);
        }
        const res = await fetch("/api/import", { method: "POST", body: fd });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "Import failed");
        acc.written += j.written;
        acc.ignored += j.ignored;
        acc.exists += j.exists;
        acc.tooLarge += j.tooLarge;
        done += batches[i].length;
        setStats({ ...acc });
        setProgress({ done, total: files.length });
      }
      setStatus("done");
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setStatus("idle");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <FolderInput className="h-5 w-5 text-indigo-600" /> Import folder
          </h2>
          <button onClick={onClose} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-3 text-sm text-slate-500">
          Nhập vào: <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">/{target}</code>
        </p>

        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
          onChange={(e) => {
            setFiles(Array.from(e.target.files || []));
            setStatus("idle");
            setProgress(null);
          }}
        />
        <button
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-lg border-2 border-dashed border-slate-300 py-6 text-sm hover:border-indigo-400 dark:border-slate-700"
        >
          {files.length ? (
            <>
              <b>{rootName}</b> · {files.length} file · {(totalBytes / 1024 / 1024).toFixed(1)} MB
            </>
          ) : (
            "Chọn folder trên máy..."
          )}
        </button>

        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={stripRoot} onChange={(e) => setStripRoot(e.target.checked)} />
          Bỏ folder gốc <b>{rootName || "..."}</b> (nhập trực tiếp nội dung bên trong)
        </label>
        <label className="mt-1 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
          Ghi đè file đã tồn tại
        </label>

        {progress && (
          <div className="mt-3 text-sm">
            <div className="h-2 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
              <div className="h-full bg-indigo-600 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            <p className="mt-1 text-slate-500">
              {progress.done}/{progress.total} file · đã ghi {stats.written}
            </p>
            {status === "done" && (
              <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
                <li className="font-medium text-emerald-600">Hoàn tất.</li>
                {stats.ignored > 0 && <li>Bỏ qua {stats.ignored} file thuộc .git / node_modules (cố ý, không cần import).</li>}
                {stats.exists > 0 && <li>Bỏ qua {stats.exists} file đã tồn tại (tick Ghi đè nếu muốn thay).</li>}
                {stats.tooLarge > 0 && <li>Bỏ qua {stats.tooLarge} file lớn hơn 20MB.</li>}
              </ul>
            )}
          </div>
        )}
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
            Đóng
          </button>
          <button
            onClick={start}
            disabled={!files.length || status !== "idle"}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {status === "running" ? "Đang import..." : status === "done" ? "Đã xong" : "Bắt đầu import"}
          </button>
        </div>
      </div>
    </div>
  );
}
