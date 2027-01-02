# AI Recruitment Platform

**AI Recruitment Platform** là nền tảng tuyển dụng trực tuyến ứng dụng trí tuệ nhân tạo (đồ án tốt nghiệp), kết nối ứng viên, nhà tuyển dụng và quản trị viên trên cùng một hệ thống (multi-tenant marketplace). Hệ thống tích hợp AI cục bộ qua Ollama để phân tích CV, chấm điểm mức độ phù hợp CV–Job và xếp hạng ứng viên.

## Tính năng nổi bật

- **Candidate (Ứng viên):** Quản lý hồ sơ cá nhân & CV (`.pdf`/`.docx`), tìm kiếm việc làm, ứng tuyển & theo dõi trạng thái, phân tích/đánh giá CV bằng AI và nhận gợi ý việc làm theo CV.
- **Recruiter (Nhà tuyển dụng):** Quản lý hồ sơ công ty & thành viên, đăng tin tuyển dụng, xử lý hồ sơ ứng viên, ghi chú nội bộ, lên lịch phỏng vấn (tự động gửi email) và sử dụng AI matching & xếp hạng ứng viên.
- **Admin (Quản trị viên):** Quản lý tài khoản người dùng, xác minh/khóa doanh nghiệp, kiểm duyệt tin tuyển dụng, giám sát đơn ứng tuyển và theo dõi dashboard thống kê.
- **AI (Ollama + `qwen3:4b-instruct`):** Phân tích CV, đánh giá chất lượng CV, phân tích JD, chấm điểm matching CV–Job và xếp hạng ứng viên theo tin tuyển dụng.

## Kiến trúc tổng thể

```text
Browser (Client) ──▶ Next.js 16 (BFF /api/bff/*) ──▶ NestJS Backend (:8080)
                                                            │
                                        ┌───────────────────┼───────────────────┐
                                        ▼                   ▼                   ▼
                                  PostgreSQL 15          Redis 7             Ollama
                                   (Prisma 7)       (Cache/RateLimit)   (qwen3:4b-instruct)
```

- **Frontend:** Next.js 16 (App Router) + BFF pattern + Tailwind CSS + shadcn/ui + TanStack Query + Zustand + `next-intl` (`vi`/`en`).
- **Backend:** NestJS + Prisma 7 + PostgreSQL + Redis + Ollama.
- **Hạ tầng:** Docker Compose điều phối `postgres`, `redis`, `backend` và `frontend`.

## Công nghệ sử dụng

- **Frontend:** Next.js 16, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Axios, Zustand, `next-intl`, Recharts.
- **Backend:** NestJS, TypeScript, Prisma 7, CASL, Passport (JWT & Google OAuth 2.0), Nodemailer.
- **Database & Cache:** PostgreSQL 15, Redis 7.
- **AI & DevOps:** Ollama (`qwen3:4b-instruct`), Docker, Docker Compose, GitHub Actions.

## Yêu cầu môi trường

- **Node.js** `24.x` và **npm**
- **Docker Desktop**
- **Ollama** cùng model `qwen3:4b-instruct`
- *(Tùy chọn)* Gmail App Password cho SMTP và Google OAuth Client ID/Secret

## Quick Start

### Chạy Local (Development)

```bash
# 1. Khởi động PostgreSQL và Redis
docker compose -f docker/docker-compose.yml up -d postgres redis

# 2. Cài đặt và chạy Backend (cổng 8080)
cd backend
npm install
cp .env.example .env
npx prisma migrate dev
npx prisma db seed
npm run start:dev

# 3. Cài đặt và chạy Frontend ở terminal khác (cổng 3000)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

### Hoặc chạy toàn bộ bằng Docker Compose

```bash
docker compose -f docker/docker-compose.yml up -d --build
```

### Tài khoản mẫu sau khi Seed

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Admin | `admin@airecruit.com` | `Password123!` |
| Candidate | `cand1@test.com` | `Password123!` |
| Recruiter | `rec1@test.com` | `Password123!` |

## Tài liệu chi tiết

- **Backend:** [Xem tài liệu Backend](./backend/README.md)
- **Frontend:** [Xem tài liệu Frontend](./frontend/README.md)
- **Tài liệu tổng hợp:** [Xem docs tổng hợp](./docs/README.md)

## Ghi chú bảo mật

- Không commit các file `.env` hoặc `.env.local` chứa khóa bí mật lên Git; luôn sử dụng `.env.example` làm mẫu cấu hình.

## Cấu trúc thư mục dự án

```text
ai-recruitment/
├── backend/             # NestJS REST API, Prisma schema & migrations
├── frontend/            # Next.js 16 App Router & BFF
├── docker/              # Docker Compose cho postgres, redis, backend, frontend
├── docs/                # Tài liệu tổng hợp đồ án
└── .github/workflows/   # GitHub Actions CI cho Backend & Frontend
```
