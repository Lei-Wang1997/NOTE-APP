"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, NotebookPen } from "lucide-react";

export default function LoginForm({ googleEnabled, error }: { googleEnabled: boolean; error?: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | undefined>(error);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(undefined);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    if (res.ok) {
      router.replace("/");
      router.refresh();
    } else {
      const j = await res.json().catch(() => ({}));
      setMsg(j.error || "Đăng nhập thất bại");
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-6 flex items-center gap-2">
        <NotebookPen className="h-6 w-6 text-indigo-600" />
        <h1 className="text-xl font-semibold">My Notes</h1>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm font-medium">Mật khẩu</label>
        <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 focus-within:ring-2 focus-within:ring-indigo-500 dark:border-slate-700">
          <Lock className="h-4 w-4 text-slate-400" />
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-transparent py-2 outline-none"
            placeholder="••••••••"
          />
        </div>
        {msg && <p className="text-sm text-red-600">{msg}</p>}
        <button
          type="submit"
          disabled={loading || !password}
          className="w-full rounded-lg bg-indigo-600 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? "Đang kiểm tra..." : "Đăng nhập"}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        quên mật khẩu?
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
      </div>

      <a
        href={googleEnabled ? "/api/auth/google" : undefined}
        aria-disabled={!googleEnabled}
        title={googleEnabled ? "" : "Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong .env.local"}
        className={`flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 py-2 font-medium dark:border-slate-700 ${
          googleEnabled ? "hover:bg-slate-50 dark:hover:bg-slate-800" : "cursor-not-allowed opacity-50"
        }`}
      >
        <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.4 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.1.8-4.6l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
        Đăng nhập với Google
      </a>
    </div>
  );
}
