# AI Recruitment Platform – Frontend

Giao diện web cho nền tảng tuyển dụng thông minh tích hợp AI, xây dựng trên **Next.js App Router** kết hợp kiến trúc **BFF (Backend-for-Frontend)**.

## Công nghệ sử dụng

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Giao diện:** Tailwind CSS, shadcn/ui, Lucide Icons, `next-themes` (Dark/Light mode)
- **Đa ngôn ngữ (i18n):** `next-intl` (Tiếng Việt mặc định / English qua cookie `NEXT_LOCALE`)
- **Quản lý dữ liệu & State:** TanStack Query, Axios, Zustand, React Hook Form + Zod
- **Biểu đồ:** Recharts

## Yêu cầu môi trường

- **Node.js:** phiên bản `24.x`
- **Backend NestJS:** đang chạy ở cổng `8080` (`http://localhost:8080/api`)
- **Ollama:** đang chạy ở host nếu sử dụng các tính năng phân tích/matching AI

## Cài đặt & chạy nhanh (Local)

```bash
# 1. Di chuyển vào thư mục frontend
cd frontend

# 2. Cài đặt thư viện
npm install

# 3. Tạo file biến môi trường từ mẫu
cp .env.example .env.local

# 4. Chạy dev server ở cổng 3000
npm run dev
```

Truy cập ứng dụng tại: `http://localhost:3000`

## Cấu trúc thư mục chính

- `app/`: Định tuyến theo App Router, chia theo nhóm vai trò `(auth)`, `(candidate)`, `(recruiter)`, `(admin)` và API BFF `app/api/bff/[...path]/route.ts`.
- `components/`: Các component giao diện dùng chung (`layout/`, `ui/`, `auth/`, `candidate/`, `recruiter/`, `admin/`, `shared/`).
- `lib/`:
  - `client/`: `api-client.ts` (Axios + single-flight auto refresh), `query-client.ts`, `query-keys.ts`.
  - `server/`: `backend-client.ts`, `bff-handler.ts`, `cookies.ts` (chỉ chạy phía server Next.js).
  - `hooks/`, `stores/`, `types/`, `validators/`, `constants/`, `utils/`.
- `i18n/` & `messages/`: Cấu hình `next-intl` và từ điển `vi.json`, `en.json`.

## Nguyên tắc BFF & Bảo mật Token

- **Trình duyệt chỉ gọi `/api/bff/*`**: Toàn bộ request từ client đi qua route handler của Next.js thay vì gọi trực tiếp backend (ngoại trừ redirect Google OAuth).
- **Access Token lưu trong RAM (Zustand)**: Không lưu `localStorage` hay cookie; tự động làm mới bằng cơ chế **single-flight refresh queue** khi gặp mã lỗi `401`.
- **Refresh Token lưu cookie `httpOnly`**: Chỉ server BFF và backend trao đổi trực tiếp, chống lộ token qua XSS.

## Biến môi trường (`.env.example`)

- `BACKEND_URL`: URL nội bộ của NestJS Backend chỉ dùng phía server BFF (không lộ ra trình duyệt).
- `NEXT_PUBLIC_BACKEND_URL`: URL công khai của Backend dùng cho trình duyệt khi chuyển hướng trực tiếp (Google OAuth).
- `NEXT_PUBLIC_APP_NAME`: Tên hiển thị của ứng dụng.

## Tài liệu liên quan

- [Mục lục tài liệu tổng hợp đồ án](../docs/README.md)
- [Hướng dẫn triển khai Docker & Local](../docs/deployment.md)
