# Tổng quan hệ thống – AI Recruitment Platform

**AI Recruitment Platform** là nền tảng tuyển dụng trực tuyến tích hợp trí tuệ nhân tạo (LLM cục bộ qua Ollama), hỗ trợ 3 nhóm người dùng chính trong quy trình tìm việc, sàng lọc hồ sơ và quản trị hệ thống.

## 1. Kiến trúc tổng thể

Hệ thống áp dụng mô hình **Next.js BFF (Backend-for-Frontend)** tách biệt với **NestJS REST API**:

```text
+--------------------+       HTTPS/HTTP       +-------------------------+
|  Browser (Client)  | ---------------------> |  Next.js 16 (Frontend)  |
|  - RAM AccessToken | <--------------------- |  - App Router + UI      |
|  - Refresh Cookie  |     /api/bff/*         |  - BFF Proxy Handler    |
+--------------------+                        +------------+------------+
                                                           |
                                              HTTP + Bearer Token
                                                           v
+--------------------+       Prisma ORM       +-------------------------+
|  PostgreSQL 15     | <--------------------> |  NestJS Backend (:8080) |
|  (UUID PrimaryKey) |                        |  - JWT + CASL + Guards  |
+--------------------+                        |  - SMTP / Multer Upload |
                                              +------+-----------+------+
                                                     |           |
                             Cache / RateLimit       |           |  REST /api/chat
                             Token Blacklist         v           v
                                              +-----------+ +-----------+
                                              |  Redis 7  | |  Ollama   |
                                              +-----------+ | qwen3:4b  |
                                                            +-----------+
```

## 2. Thành phần công nghệ

- **Frontend (`frontend/`):** Next.js 16 (App Router, TypeScript), Tailwind CSS, shadcn/ui, TanStack Query, Zustand, `next-intl` (`vi`/`en`), Recharts.
- **Backend (`backend/`):** NestJS (CommonJS, TypeScript), Prisma 7 (`@prisma/adapter-pg`), CASL phân quyền theo ownership, Helmet + Throttler + Redis Rate Limit, Nodemailer SMTP, Passport JWT & Google OAuth 2.0, `pdf-parse` + `mammoth`.
- **Hạ tầng:** PostgreSQL 15, Redis 7, Ollama (`qwen3:4b-instruct`), Docker & Docker Compose.

## 3. Ba vai trò người dùng

1. **Candidate (Ứng viên):** Quản lý hồ sơ năng lực, tải lên CV (`.pdf`/`.docx`), tìm kiếm & ứng tuyển việc làm, theo dõi trạng thái & lịch phỏng vấn, sử dụng AI phân tích/đánh giá CV và gợi ý việc làm phù hợp.
2. **Recruiter (Nhà tuyển dụng):** Quản lý hồ sơ doanh nghiệp & nhân sự tuyển dụng, đăng và quản lý tin tuyển dụng, xem hồ sơ ứng viên, cập nhật trạng thái ứng tuyển, lên lịch phỏng vấn (tự động gửi email thông báo), sử dụng AI phân tích JD, chấm điểm matching CV–Job và xếp hạng ứng viên.
3. **Administrator (Quản trị viên):** Theo dõi dashboard thống kê toàn hệ thống, quản lý & khóa/mở khóa tài khoản người dùng, xác minh/từ chối/khóa doanh nghiệp, kiểm duyệt/ẩn tin tuyển dụng và theo dõi toàn bộ đơn ứng tuyển.

---

[← Quay lại Mục lục tài liệu](./README.md)
