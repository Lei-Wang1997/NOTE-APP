import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { config } from "@/lib/config";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  google_disabled: "Đăng nhập Google chưa được cấu hình (GOOGLE_CLIENT_ID/SECRET).",
  google_state: "Phiên đăng nhập Google không hợp lệ, thử lại.",
  google_token: "Không lấy được token từ Google.",
  google_userinfo: "Không đọc được thông tin tài khoản Google.",
  google_email: "Tài khoản Google chưa xác minh email.",
  google_not_allowed: "Email này không nằm trong danh sách được phép (ALLOWED_EMAILS).",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getSession()) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="flex min-h-full items-center justify-center p-4">
      <LoginForm googleEnabled={config.google.enabled} error={error ? ERRORS[error] || error : undefined} />
    </main>
  );
}
