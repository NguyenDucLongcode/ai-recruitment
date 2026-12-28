# AI Recruitment – AI-powered Recruitment Platform

Nền tảng tuyển dụng tích hợp AI hỗ trợ 3 vai trò: **Candidate**, **Recruiter**, **Administrator**.

---

## 1. Cấu trúc dự án

```text
Project/
├── backend/              # NestJS (CommonJS) + Prisma 7 + PostgreSQL + Redis + Ollama AI
│   ├── prisma/           # schema.prisma, migrations, seed.ts
│   ├── src/
│   │   ├── common/       # Decorators, configs, filters, interceptors, middleware
│   │   ├── core/         # Guards (JWT, Roles), CASL authorization
│   │   ├── infrastructure/ # PrismaService, RedisService, RateLimitGuard
│   │   ├── monitoring/   # HealthCheck (/api/health)
│   │   └── modules/      # auth, candidate, company, job, application, notification, ai, admin
│   ├── uploads/          # Lưu trữ CV & logo doanh nghiệp (gitignored)
│   ├── Dockerfile
│   └── .env.example
├── frontend/             # Next.js + TypeScript + Tailwind CSS (dự kiến)
└── docker/
    └── docker-compose.yml
```

---

## 2. Yêu cầu hệ thống

- **Node.js:** `>= 24`
- **Docker Desktop** (PostgreSQL 15 + Redis 7)
- **Ollama** (chạy model AI local, mặc định `qwen3:4b` hoặc `qwen3:4b-instruct`)

---

## 3. Hướng dẫn cài đặt (Local Development)

1. **Clone repository & cài đặt dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Cấu hình biến môi trường:**
   ```bash
   cp .env.example .env
   ```
   Cập nhật `SMTP_*`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` trong `backend/.env` nếu sử dụng gửi mail thật và đăng nhập Google OAuth2.

3. **Khởi động PostgreSQL & Redis bằng Docker:**
   ```bash
   docker compose -f docker/docker-compose.yml up -d postgres redis
   ```

4. **Chạy migration & seed dữ liệu mẫu:**
   ```bash
   cd backend
   npx prisma migrate dev
   npx prisma db seed
   ```

5. **Chạy Ollama (AI Engine):**
   ```bash
   ollama pull qwen3:4b-instruct
   ollama serve
   ```

6. **Khởi động Backend:**
   ```bash
   npm run start:dev
   ```
   - API base URL: `http://localhost:8080/api`
   - Swagger UI: `http://localhost:8080/docs`
   - Health check: `http://localhost:8080/api/health`

---

## 4. Chạy toàn bộ bằng Docker

```bash
docker compose -f docker/docker-compose.yml up -d --build
```
Container `backend` sẽ kết nối tới `postgres`, `redis` trong cùng network và gọi Ollama trên máy host qua `http://host.docker.internal:11434`.

---

## 5. Tài khoản mẫu sau khi Seed

Mật khẩu chung cho tất cả tài khoản mẫu: `Password123!`

| Vai trò | Email | Ghi chú |
| :--- | :--- | :--- |
| **ADMIN** | `admin@airecruit.com` | Quản trị toàn hệ thống |
| **CANDIDATE** | `cand1@test.com` | Có profile, skills, experience, education, certificate, CV |
| **CANDIDATE** | `cand2@test.com` | Có profile, skills, experience, education, certificate, CV |
| **CANDIDATE** | `cand3@test.com` | Có profile, skills, experience, education, certificate, CV |
| **RECRUITER** | `rec1@test.com` | Thuộc công ty **TechCorp** (`VERIFIED`) |
| **RECRUITER** | `rec2@test.com` | Thuộc công ty **StartupX** (`PENDING`) |

---

## 6. Danh sách nhóm Endpoint chính

- **Auth (`/api/auth`):** `register`, `verify-email`, `login` (access token + `refresh_token` httpOnly cookie), `refresh`, `logout` (Redis blacklist), `forgot-password`, `reset-password`, `change-password`, `me`, `google`, `google/callback`.
- **Candidate (`/api/candidate`):** `profile`, `skills`, `experiences`, `educations`, `certificates`, `cvs` (upload/default/delete/download), `ai-history`.
- **Companies (`/api/companies`):** public list/detail (`VERIFIED`), recruiter `POST /`, `GET /me`, `PUT /:id`, `POST /:id/logo`, quản lý `recruiters`, admin `verify`/`reject`.
- **Jobs (`/api/jobs`):** public search/filter/detail (`APPROVED` & chưa hết hạn), recruiter `POST /`, `GET /me`, `GET /me/:id`, `PUT /:id`, `submit`, `archive`, `DELETE /:id`, admin `approve`/`reject`, cron tự động hết hạn mỗi giờ.
- **Applications (`/api/applications`):** candidate `POST /`, `GET /my`, `GET /my/:id`, `withdraw`; recruiter `GET /job/:jobId`, `GET /:id`, `PUT /:id/status`, `notes`, `interviews`, `history`.
- **Notifications (`/api/notifications`):** `GET /`, `PUT /:id/read`, `PUT /read-all`.
- **AI (`/api/ai`):** candidate `cv/:cvId/analyze`, `cv/:cvId/evaluate`, `jobs/suggest`; recruiter `job/:jobId/parse`, `match`, `match/ranking` (Redis cache TTL 1h).
- **Admin (`/api/admin`):** `users` (list/detail/lock/unlock), `companies` (list/verify/reject/lock), `jobs` (list/approve/reject/hide), `dashboard`.

---

## 7. Lưu ý bảo mật

- **Tuyệt đối không commit file `.env`** hoặc các thông tin bí mật (`JWT_*_SECRET`, `SMTP_PASS`, `GOOGLE_CLIENT_SECRET`) lên Git.
- Không commit thư mục `backend/uploads/`.
