# My Notes

Ứng dụng note cá nhân: một Next.js app duy nhất (UI + API), không cần backend riêng.
Mở ra là thấy cây thư mục giống folder trên máy, xem / sửa / xóa / đổi tên file,
upload ảnh, import cả folder, tìm kiếm toàn văn, note nhanh, dùng được trên điện thoại (PWA).

## Chạy local

```bash
npm install
npm run dev        # http://localhost:3000
```

Mật khẩu mặc định trong `.env.local` là `admin123`. Đổi ngay trong file đó.

Folder chứa note là `DATA_DIR` (mặc định `./data`). Có 2 cách nạp note cũ:

1. Trong app: nút **Import folder** (hoặc nút trên màn hình trống) rồi chọn folder trên máy.
   Tick "Bỏ folder gốc" nếu muốn nhập thẳng nội dung bên trong.
2. Trỏ thẳng vào repo note có sẵn: `DATA_DIR=C:/Users/.../Desktop/document/note` và bật
   `GIT_AUTOCOMMIT=true` để mỗi lần lưu tự `git commit`.

## Đăng nhập

| Cách | Cấu hình |
|---|---|
| Mật khẩu (mặc định) | `APP_PASSWORD` (plain) hoặc `APP_PASSWORD_HASH` (bcrypt, tạo bằng `npm run hash -- "mat-khau"`) |
| Google (khi quên mật khẩu) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS=email-cua-ban@gmail.com` |

Tạo Google OAuth Client tại Google Cloud Console → APIs & Services → Credentials →
OAuth client ID (Web application). Authorized redirect URI:

```
http://localhost:3000/api/auth/google/callback
https://<domain-cua-ban>/api/auth/google/callback
```

Nút Google chỉ bật khi đã điền đủ 2 biến. Chỉ email trong `ALLOWED_EMAILS` mới vào được.

Phiên đăng nhập là cookie HttpOnly ký bằng `AUTH_SECRET`, sống `SESSION_DAYS` ngày.
Sai mật khẩu 5 lần sẽ khóa 15 phút theo IP.

## Phím tắt / mẹo

- `Ctrl+S` lưu file. Lưu sẽ bị từ chối nếu file đã bị sửa ở thiết bị khác (tải lại rồi lưu).
- Dán (Ctrl+V) hoặc kéo ảnh vào editor: ảnh được upload vào `images/` cạnh file và chèn đường dẫn.
- File `.md` có nút xem trước Markdown.
- Nút ⚡ góc phải dưới: note nhanh, nối vào `inbox.txt` ở thư mục gốc kèm thời gian.
- Đường dẫn file đang mở nằm trên URL (`#path`), bookmark được.

## API

| Method | Route | Mô tả |
|---|---|---|
| POST | `/api/auth/login` `{password}` | Đăng nhập mật khẩu |
| GET | `/api/auth/google` → `/callback` | Đăng nhập Google |
| POST | `/api/auth/logout` | Đăng xuất |
| GET | `/api/tree` | Toàn bộ cây thư mục |
| GET/PUT/POST/PATCH/DELETE | `/api/file` | Đọc / lưu / tạo / đổi tên / xóa |
| GET | `/api/raw?path=` | Bytes thô (ảnh, tải xuống) |
| POST | `/api/upload` | Upload file vào folder |
| POST | `/api/import` | Import folder theo batch |
| GET | `/api/search?q=` | Tìm theo tên và nội dung |
| POST | `/api/quick` `{text}` | Note nhanh vào `inbox.txt` |

Mọi route (trừ auth) đều yêu cầu cookie đăng nhập và chặn path traversal (`..`, `.git`).

## Deploy: lưu ý quan trọng về Firebase

App này lưu note **trên filesystem** của server (`src/lib/storage.ts`). Firebase Hosting +
Cloud Functions / App Hosting **không có ổ đĩa bền**: mỗi lần cold start là mất dữ liệu.
Nên chọn một trong hai:

- **Có filesystem** (khuyên dùng, không cần sửa code): VPS nhỏ, Oracle Cloud Free Tier,
  Fly.io với volume, Railway với volume, hoặc máy ở nhà + Cloudflare Tunnel.
  Chạy `npm run build && npm run start`, đặt sau HTTPS.
- **Firebase**: giữ nguyên UI và API, viết lại `src/lib/storage.ts` để đọc/ghi vào
  Firebase Storage (hoặc Firestore cho text), và bỏ `GIT_AUTOCOMMIT`. Toàn bộ chỗ chạm
  file đều nằm trong file đó, các route không phải sửa.

Khi deploy nhớ đổi `AUTH_SECRET`, dùng `APP_PASSWORD_HASH` thay cho `APP_PASSWORD`,
và thêm redirect URI production vào Google OAuth Client.
