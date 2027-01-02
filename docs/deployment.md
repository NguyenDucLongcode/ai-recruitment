# Hướng dẫn Triển khai & Chạy hệ thống

Tài liệu hướng dẫn chạy toàn bộ hệ thống **AI Recruitment Platform** bằng Docker Compose hoặc chạy trực tiếp trên máy cá nhân (Local).

## 1. Chuẩn bị chung

1. **Docker Desktop** (nếu chạy qua Docker hoặc chạy PostgreSQL + Redis trong container).
2. **Node.js 24** (nếu chạy local).
3. **Ollama** cài đặt trên máy host và tải sẵn model:
   ```bash
   ollama pull qwen3:4b-instruct
   ollama serve
   ```
   > Lưu ý: Khi backend chạy trong Docker, `OLLAMA_BASE_URL` mặc định trỏ tới `http://host.docker.internal:11434` để gọi Ollama trên máy host.

## 2. Chạy toàn bộ hệ thống bằng Docker Compose

File cấu hình nằm tại [docker/docker-compose.yml](../docker/docker-compose.yml), gồm 4 service: `postgres`, `redis`, `backend`, `frontend`.

```bash
# Kiểm tra cú pháp file compose
docker compose -f docker/docker-compose.yml config

# Build và khởi động toàn bộ 4 container ở chế độ nền
docker compose -f docker/docker-compose.yml up -d --build

# Kiểm tra trạng thái healthy của các container
docker compose -f docker/docker-compose.yml ps
```

Sau khi khởi động thành công:
- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:8080/api/health`
- **Swagger Docs:** `http://localhost:8080/docs`

> Lưu ý: Nếu lần đầu chạy trên database trống, chạy migrate & seed từ thư mục `backend/`:
> ```bash
> cd backend
> npx prisma migrate deploy
> npx prisma db seed
> ```

## 3. Chạy Local (Phát triển)

```bash
# 1. Chỉ khởi động PostgreSQL và Redis bằng Docker
docker compose -f docker/docker-compose.yml up -d postgres redis

# 2. Chạy Backend (cổng 8080)
cd backend
npm install
cp .env.example .env   # Cập nhật DATABASE_URL, SMTP, GOOGLE OAuth nếu cần
npx prisma migrate dev
npx prisma db seed
npm run start:dev

# 3. Mở terminal khác chạy Frontend (cổng 3000)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

## 4. Biến môi trường cần thiết

### Backend (`backend/.env`)
- `DATABASE_URL`: Chuỗi kết nối PostgreSQL (local: `postgresql://postgres:123456@localhost:5433/ai_recruitment?schema=public`).
- `REDIS_HOST`, `REDIS_PORT`: Kết nối Redis (`localhost`, `6379`).
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES`, `JWT_REFRESH_EXPIRES`: Cấu hình JWT.
- `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`: Cấu hình Ollama (`qwen3:4b-instruct`).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`: Gmail App Password để gửi mã xác thực 6 số & email phỏng vấn.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`: Cấu hình Google OAuth 2.0.
- `FRONTEND_URL`, `CORS_ORIGIN`: `http://localhost:3000`.

### Frontend (`frontend/.env.local`)
- `BACKEND_URL`: `http://localhost:8080/api` (dùng nội bộ server BFF; trong Docker là `http://backend:8080/api`).
- `NEXT_PUBLIC_BACKEND_URL`: `http://localhost:8080/api` (dùng cho trình duyệt khi chuyển hướng Google OAuth).
- `NEXT_PUBLIC_APP_NAME`: `AI Recruitment Platform`.

## 5. Tài khoản mẫu sau khi Seed (`Password123!`)

| Vai trò | Email | Mật khẩu | Ghi chú |
| --- | --- | --- | --- |
| `ADMIN` | `admin@airecruit.com` | `Password123!` | Quản trị toàn hệ thống |
| `CANDIDATE` | `cand1@test.com`, `cand2@test.com`, `cand3@test.com` | `Password123!` | Đã có profile, skills, kinh nghiệm |
| `RECRUITER` | `rec1@test.com` | `Password123!` | Thuộc công ty `TechCorp` (`VERIFIED`) |
| `RECRUITER` | `rec2@test.com` | `Password123!` | Thuộc công ty `StartupX` (`PENDING`) |

## 6. Chạy từ Docker Hub Public Image (không cần build lại)

Mỗi lần push lên nhánh `main`, GitHub Actions tự động build và đẩy image công khai (không chứa `.env` hay secret) lên Docker Hub:

- **Backend:** `longnguyencode/ai-recruitment-backend:latest` (và tag theo commit `longnguyencode/ai-recruitment-backend:sha-<commit>`)
- **Frontend:** `longnguyencode/ai-recruitment-frontend:latest` (và tag theo commit `longnguyencode/ai-recruitment-frontend:sha-<commit>`)

### Pull image trực tiếp (không cần đăng nhập Docker Hub)

```bash
docker pull longnguyencode/ai-recruitment-backend:latest
docker pull longnguyencode/ai-recruitment-frontend:latest
```

### Chạy cùng PostgreSQL & Redis

> **Lưu ý bảo mật:** Toàn bộ thông tin nhạy cảm (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SMTP_PASS`, `GOOGLE_CLIENT_SECRET`) **không nằm trong image** mà phải truyền qua biến môi trường hoặc `--env-file` khi chạy container.

```bash
# 1. Tạo network và chạy Postgres + Redis
docker network create ai_recruitment_net
docker run -d --name ai_postgres --network ai_recruitment_net -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=123456 -e POSTGRES_DB=ai_recruitment -p 5433:5432 postgres:15-alpine
docker run -d --name ai_redis --network ai_recruitment_net -p 6379:6379 redis:7-alpine

# 2. Chạy Backend (truyền file .env thật ở máy host lúc runtime)
docker run -d --name ai_backend --network ai_recruitment_net -p 8080:8080 --add-host=host.docker.internal:host-gateway --env-file ./backend/.env longnguyencode/ai-recruitment-backend:latest

# 3. Chạy Frontend (trỏ BACKEND_URL nội bộ tới container ai_backend)
docker run -d --name ai_frontend --network ai_recruitment_net -p 3000:3000 -e BACKEND_URL=http://ai_backend:8080/api -e NODE_ENV=production longnguyencode/ai-recruitment-frontend:latest
```

---

[← Quay lại Mục lục tài liệu](./README.md)
