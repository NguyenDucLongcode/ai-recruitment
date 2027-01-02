# Xử lý Sự cố thường gặp (Troubleshooting)

Tổng hợp các lỗi phổ biến trong quá trình cài đặt, build Docker và vận hành hệ thống.

## 1. Xung đột cổng (Port Conflict `3000` / `8080`)

- **Triệu chứng:** `Error: listen EADDRINUSE: address already in use :::3000` hoặc `:::8080`.
- **Cách xử lý (Windows PowerShell):**
  ```powershell
  netstat -ano | findstr :8080
  taskkill /PID <PID_TIM_DUOC> /F
  ```

## 2. Docker build context lớn hoặc kẹt file tạm (`.claude`, `.next`, `node_modules`)

- **Nguyên nhân:** Thiếu `.dockerignore` làm Docker gửi cả `node_modules`, `.next` hoặc thư mục cấu hình thừa vào build context.
- **Cách xử lý:** Đảm bảo [frontend/.dockerignore](../frontend/.dockerignore) và `backend/.dockerignore` đã loại trừ `node_modules`, `.next`, `.env*`, `.git`, `*.log`.

## 3. Ollama bị Timeout hoặc phản hồi chậm lần đầu

- **Nguyên nhân:** Model `qwen3:4b-instruct` cần nạp vào RAM/VRAM ở lần gọi đầu tiên, hoặc chạy trên CPU.
- **Cách xử lý:**
  - Chạy preload trước khi demo: `ollama run qwen3:4b-instruct "Xin chào"`.
  - Đảm bảo `OLLAMA_MODEL=qwen3:4b-instruct` và backend đã cấu hình timeout 120s.
  - Nếu backend chạy trong Docker, `OLLAMA_BASE_URL` phải là `http://host.docker.internal:11434`.

## 4. Lệch Prisma Migration hoặc thiếu Prisma Client

- **Triệu chứng:** Lỗi bảng/cột không tồn tại hoặc `Cannot find module '.../generated/prisma/client'`.
- **Cách xử lý:**
  ```bash
  cd backend
  npx prisma generate
  npx prisma migrate deploy
  ```

## 5. Gửi Email SMTP thất bại (Gmail)

- **Nguyên nhân:** Dùng mật khẩu tài khoản Google thay vì **App Password**, hoặc bật xác minh 2 bước chưa tạo App Password.
- **Cách xử lý:** Tạo App Password 16 ký tự trong Google Account Security và điền vào `SMTP_PASS` trong `backend/.env`.

## 6. Lỗi chuyển hướng Google OAuth 2.0

- **Triệu chứng:** `redirect_uri_mismatch` hoặc callback xong không nhận được phiên đăng nhập.
- **Cách xử lý:**
  - Kiểm tra `GOOGLE_CALLBACK_URL=http://localhost:8080/api/auth/google/callback` khớp chính xác với Authorized redirect URI trên Google Cloud Console.
  - Kiểm tra `NEXT_PUBLIC_BACKEND_URL=http://localhost:8080/api` trong `frontend/.env.local` và `FRONTEND_URL=http://localhost:3000` trong `backend/.env`.

## 7. Bảng xếp hạng AI Matching hiển thị dữ liệu cache cũ trong Redis

- **Nguyên nhân:** Endpoint `GET /api/ai/match/ranking` cache kết quả trong Redis theo `jobId` (TTL 1 giờ) để giảm tải gọi LLM.
- **Cách xử lý:** Truyền query `?refresh=true` (nút "Chấm điểm lại" trên UI) hoặc xóa key `ai:ranking:*` trong Redis.

## 8. Frontend BFF không gọi được Backend khi chạy Docker

- **Triệu chứng:** Container `frontend` báo `ECONNREFUSED 127.0.0.1:8080`.
- **Cách xử lý:** Đảm bảo `BACKEND_URL` trong container `frontend` là `http://backend:8080/api` (tên service trong `docker-compose.yml`), còn `NEXT_PUBLIC_BACKEND_URL` vẫn là `http://localhost:8080/api` để trình duyệt ngoài host truy cập được.

---

[← Quay lại Mục lục tài liệu](./README.md)
