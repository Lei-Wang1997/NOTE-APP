"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror, { EditorView, type Extension } from "@uiw/react-codemirror";
import { githubLight, githubDark } from "@uiw/codemirror-theme-github";
import { javascript } from "@codemirror/lang-javascript";
import { markdown } from "@codemirror/lang-markdown";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { java } from "@codemirror/lang-java";
import { languages } from "@codemirror/language-data";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Download, Eye, Pencil, Save } from "lucide-react";
import { api, extOf, fmtSize, parentOf, rawUrl, type FileData } from "@/lib/client";

function langFor(path: string): Extension[] {
  switch (extOf(path)) {
    case "js":
    case "jsx":
      return [javascript({ jsx: true })];
    case "ts":
    case "tsx":
      return [javascript({ jsx: true, typescript: true })];
    case "md":
    case "markdown":
      return [markdown({ codeLanguages: languages })];
    case "html":
    case "htm":
    case "vue":
      return [html()];
    case "css":
    case "scss":
      return [css()];
    case "json":
      return [json()];
    case "java":
      return [java()];
    default:
      return [];
  }
}

export default function Editor({
  file,
  onSaved,
  onDirty,
  onUploaded,
}: {
  file: FileData;
  onSaved: (mtime: number, content: string) => void;
  onDirty: (dirty: boolean) => void;
  onUploaded: () => void;
}) {
  const [value, setValue] = useState(file.content ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const viewRef = useRef<EditorView | null>(null);
  const dirty = value !== (file.content ?? "");
  const isDark = typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isMd = extOf(file.path) === "md";

  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  async function save() {
    if (saving) return;
    setSaving(true);
    setMsg(null);
    try {
      const r = await api.save(file.path, value, file.mtime);
      onSaved(r.mtime, value);
      setMsg("Đã lưu");
      setTimeout(() => setMsg(null), 1500);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // Ctrl+S
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, file, saving]);

  // Paste / drop images -> upload next to file, insert path
  const pasteExt = useMemo(
    () =>
      EditorView.domEventHandlers({
        paste: (e, view) => handleFiles(Array.from(e.clipboardData?.files || []), view, e),
        drop: (e, view) => handleFiles(Array.from(e.dataTransfer?.files || []), view, e),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [file.path],
  );
  function handleFiles(files: File[], view: EditorView, e: Event) {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (imgs.length === 0) return false;
    e.preventDefault();
    const dir = parentOf(file.path);
    const imgDir = dir ? `${dir}/images` : "images";
    void api.upload(imgDir, imgs).then((r) => {
      const text = r.saved.map((p) => (isMd ? `![](${p.split("/").pop()})` : `[img] ${p}`)).join("\n");
      const pos = view.state.selection.main.head;
      view.dispatch({ changes: { from: pos, insert: text + "\n" } });
      onUploaded();
    });
    return true;
  }

  const extensions = useMemo(() => [...langFor(file.path), EditorView.lineWrapping, pasteExt], [file.path, pasteExt]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-1.5 text-xs text-slate-500 dark:border-slate-800">
        <span className="truncate font-medium text-slate-700 dark:text-slate-200">{file.path}</span>
        <span className="hidden sm:inline">{fmtSize(file.size)}</span>
        {dirty && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-700">chưa lưu</span>}
        {msg && <span className={msg === "Đã lưu" ? "text-emerald-600" : "text-red-600"}>{msg}</span>}
        <span className="flex-1" />
        {isMd && (
          <button onClick={() => setPreview(!preview)} className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800" title="Preview">
            {preview ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
        <a href={rawUrl(file.path) + "&download=1"} className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800" title="Tải xuống">
          <Download className="h-4 w-4" />
        </a>
        <button
          onClick={save}
          disabled={!dirty || saving}
          className="flex items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-white hover:bg-indigo-700 disabled:opacity-40"
          title="Ctrl+S"
        >
          <Save className="h-3.5 w-3.5" /> Lưu
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {preview ? (
          <div className="prose-md max-w-3xl p-4">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              urlTransform={(u) => (/^(https?:|data:|\/)/.test(u) ? u : rawUrl([parentOf(file.path), u].filter(Boolean).join("/")))}
            >
              {value}
            </ReactMarkdown>
          </div>
        ) : (
          <CodeMirror
            value={value}
            height="100%"
            style={{ height: "100%" }}
            theme={isDark ? githubDark : githubLight}
            extensions={extensions}
            onChange={setValue}
            onCreateEditor={(v) => (viewRef.current = v)}
            basicSetup={{ foldGutter: true, highlightActiveLine: true, autocompletion: false }}
          />
        )}
      </div>
    </div>
  );
}
