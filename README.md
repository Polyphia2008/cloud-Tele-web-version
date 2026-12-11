# TeleCloud Web (Next.js)

Giao diện web nhanh và mượt cho [telecloud-go](https://github.com/dabeecao/telecloud-go) v3.9.2 (lưu trữ không giới hạn trên Telegram).
Giữ nguyên backend Go, chỉ thay frontend bằng **Next.js 15 + React 19 + shadcn/ui (Radix) + Tailwind v4**, giao diện tối kiểu shadcn neutral, font Geist.

## Tính năng đã hoàn thành
- Trình hướng dẫn cài đặt (`/setup`): tài khoản admin, API ID/Hash, đăng nhập Telegram (SĐT + mã / QR / mật khẩu 2FA), nhóm log, bot pool, khởi động lại backend.
- Đăng nhập, đổi mật khẩu bắt buộc (Basic Auth), đăng xuất.
- Trình duyệt tệp: lưới/danh sách, breadcrumb, tìm kiếm, sắp xếp, chọn nhiều, menu chuột phải, kéo thả, phím tắt, đổi tên, tạo thư mục, di chuyển/sao chép/dán, xoá vào thùng rác.
- Tải lên có thể tiếp tục (chunk, SHA-256 từng chunk + toàn tệp, song song, retry), tải về tệp/thư mục (zip), tải từ URL (remote upload), bảng tiến độ truyền tải (WebSocket + dự phòng polling).
- Xem trước ảnh/video/âm thanh/PDF/văn bản, ảnh thu nhỏ.
- Thùng rác (khôi phục / xoá vĩnh viễn), quản lý liên kết chia sẻ (có mật khẩu), trang chia sẻ công khai `/s/[token]`.
- Cài đặt: mật khẩu, WebDAV, Upload API, S3, bot pool, người dùng con (admin).

## Kiến trúc
```
Trình duyệt ── Next.js (:3000) ── /tc/*  (rewrite, cùng origin: cookie + CSRF) ──> telecloud-go (:8091)
                       └── /api/bootstrap | /api/session | /api/share/[token]   (route handler, đọc trạng thái từ HTML backend)
```
- Mọi request tới backend đi qua `/tc/*` nên cookie `session_token` (HttpOnly) và `csrf_token` / header `X-CSRF-Token` hoạt động như bản gốc.
- Backend chỉ trả thông tin phiên và metadata chia sẻ dưới dạng HTML, nên 3 route handler ở trên bóc tách thành JSON.

## Chạy cục bộ
```bash
cp .env.example .env.local     # BACKEND_URL=http://127.0.0.1:8091
npm install
npm run build && npm start     # http://localhost:3000
```
Backend: tải binary tại https://github.com/dabeecao/telecloud-go/releases (v3.9.2) rồi chạy với `PORT=8091`.

## Triển khai VPS (Docker Compose)
```bash
mkdir -p data && sudo chmod 777 data
docker compose up -d --build
# mở http://<ip>:3000 và làm theo trình hướng dẫn /setup
```
`docker-compose.yml` gồm `telecloud` (ảnh `ghcr.io/dabeecao/telecloud-go:3.9.2`, không công khai cổng) và `web` (Next.js standalone, biến `BACKEND_URL`).
Nên đặt sau reverse proxy HTTPS (Caddy/Nginx). Nếu bật WebSocket qua proxy, nhớ cho phép header `Upgrade`.

## Thông tin Telegram
API ID, API Hash, bot token **chỉ nhập trong trình hướng dẫn `/setup` lúc chạy** (backend mã hoá lưu trong DB). Repo này không chứa bất kỳ thông tin xác thực nào.

## Chưa kiểm chứng / hạn chế
- WebSocket `/tc/api/ws` qua rewrite của Next chưa được kiểm chứng; nếu không mở được, UI tự dùng polling `/api/tasks`.
- Đăng nhập Telegram cần mã xác nhận thật nên chưa kiểm thử đầu-cuối với tài khoản thật.

## Bước tiếp theo gợi ý
- Kiểm thử đầu-cuối với tài khoản Telegram thật, tối ưu danh sách ảo hoá cho thư mục rất lớn, thêm i18n (EN).

## Công nghệ
Next.js 15.5, React 19, Tailwind v4, shadcn/ui (new-york, `radix-ui`), TanStack Query, zustand, next-themes, sonner, hash-wasm.
