# AI Recruitment Platform – Backend

Hệ thống backend cho nền tảng tuyển dụng tích hợp AI (**Candidate**, **Recruiter**, **Administrator**), xây dựng bằng **NestJS (CommonJS)**, **Prisma 7** với **PostgreSQL**, **Redis** (rate limiting, access token blacklist, cache) và **Ollama** (xử lý AI local).

---

## Tech Stack

- **Framework:** NestJS 12 (TypeScript, CommonJS)
- **Database & ORM:** PostgreSQL 15 + Prisma 7 (`@prisma/adapter-pg`, UUID primary keys)
- **Cache & Rate Limit:** Redis 7 (`ioredis`)
- **Auth & Security:** JWT (Access Token + `refresh_token` httpOnly cookie), Google OAuth2, CASL (`@casl/ability`, `@casl/prisma`), Helmet, CORS, Nodemailer SMTP
- **AI Engine:** Ollama local (`qwen3:4b` / `qwen3:4b-instruct`), `pdf-parse`, `mammoth`
- **Docs:** Swagger (`/docs`)

---

## Yêu cầu môi trường

- **Node.js:** `>= 24`
- **Docker Desktop** (chạy PostgreSQL và Redis)
- **Ollama** (chạy LLM local cho module AI)

---

## Quick Start

```bash
git clone <repo-url>
cd backend
npm install
cp .env.example .env
docker compose -f ../docker/docker-compose.yml up -d postgres redis
npx prisma migrate dev
npx prisma db seed
npm run start:dev
```

- API Base URL: `http://localhost:8080/api`
- Swagger UI: `http://localhost:8080/docs`
- Health Check: `http://localhost:8080/api/health`

---

## Tài khoản mẫu sau Seed

Mật khẩu chung cho tất cả tài khoản mẫu: `Password123!`

| Vai trò | Email | Ghi chú |
| :--- | :--- | :--- |
| `ADMIN` | `admin@airecruit.com` | Quản trị hệ thống |
| `CANDIDATE` | `cand1@test.com` | Có profile, skills, experience, education, certificate, CV |
| `RECRUITER` | `rec1@test.com` | Thuộc công ty TechCorp (`VERIFIED`) |

*(Ngoài ra seed còn tạo thêm `cand2@test.com`, `cand3@test.com` và `rec2@test.com`.)*

---

## Nhóm Endpoint chính

- **Auth (`/api/auth`):** 11 endpoints (đăng ký, xác thực email, đăng nhập, refresh cookie, đăng xuất, quên/đổi mật khẩu, Google OAuth2)
- **Candidate (`/api/candidate`):** 24 endpoints (profile, skills, experiences, educations, certificates, upload/quản lý/tải CV, lịch sử AI)
- **Companies (`/api/companies`):** 12 endpoints (xem công ty public, đăng ký/cập nhật/logo, quản lý recruiter, admin duyệt)
- **Jobs (`/api/jobs`):** 12 endpoints (tìm kiếm/lọc public, CRUD & submit/archive recruiter, admin duyệt, cron tự hết hạn)
- **Applications (`/api/applications`):** 12 endpoints (ứng tuyển, rút đơn, đổi trạng thái, ghi chú nội bộ, phỏng vấn, lịch sử)
- **Notifications (`/api/notifications`):** 3 endpoints (xem thông báo, đánh dấu đã đọc)
- **AI (`/api/ai`):** 6 endpoints (phân tích/đánh giá CV, gợi ý việc làm, phân tích JD, matching CV-Job, xếp hạng ứng viên)
- **Admin (`/api/admin`):** 13 endpoints (quản lý user, company, kiểm duyệt job, dashboard thống kê)
- **Monitoring (`/api/health`):** 1 endpoint kiểm tra kết nối PostgreSQL

---

## Tài liệu chi tiết

- [Kiến trúc hệ thống](./docs/architecture.md)
- [Cài đặt môi trường](./docs/setup.md)
- [Chạy bằng Docker](./docs/docker.md)
- [API Reference](./docs/api-reference.md)
- [Cơ sở dữ liệu](./docs/database.md)
- [Xác thực & Bảo mật](./docs/auth-security.md)
- [Module AI](./docs/ai-module.md)
- [Xử lý sự cố](./docs/troubleshooting.md)

---

## Ghi chú bảo mật

- **Không commit file `.env`** hoặc các khóa bí mật (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SMTP_PASS`, `GOOGLE_CLIENT_SECRET`) lên Git.
- Không commit thư mục `uploads/`.

---

Xem thêm: [Mục lục tài liệu](./docs/README.md)
