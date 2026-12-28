# Chạy hệ thống bằng Docker

## 1. Cấu trúc `docker/docker-compose.yml`

File `docker/docker-compose.yml` định nghĩa 3 service dùng chung mạng `ai_recruitment_net`:

| Service | Image / Build | Port | Ghi chú |
| :--- | :--- | :--- | :--- |
| `postgres` | `postgres:15-alpine` | `5433:5432` | Database `ai_recruitment`, volume `ai_recruitment_postgres_data`, có `healthcheck` |
| `redis` | `redis:7-alpine` | `6379:6379` | Volume `ai_recruitment_redis_data`, có `healthcheck` |
| `backend` | Build từ `../backend/Dockerfile` | `8080:8080` | Chờ `postgres` và `redis` healthy, mount `../backend/uploads:/app/uploads` |

---

## 2. Các lệnh Docker thường dùng

Chạy từ thư mục gốc dự án (hoặc truyền `-f docker/docker-compose.yml`):

```bash
# Kiểm tra cú pháp docker-compose
docker compose -f docker/docker-compose.yml config

# Build và khởi động toàn bộ service ở chế độ nền
docker compose -f docker/docker-compose.yml up -d --build

# Chỉ khởi động Postgres và Redis (khi chạy backend local)
docker compose -f docker/docker-compose.yml up -d postgres redis

# Xem trạng thái các container
docker compose -f docker/docker-compose.yml ps

# Xem logs của backend
docker compose -f docker/docker-compose.yml logs -f backend

# Dừng và xóa container (giữ lại volumes dữ liệu)
docker compose -f docker/docker-compose.yml down
```

---

## 3. Migrate & Seed trong container Backend

Sau khi container `ai_recruitment_backend` đã chạy:

```bash
# Áp dụng migration vào database
docker exec -it ai_recruitment_backend npx prisma migrate deploy

# Chạy seed dữ liệu mẫu
docker exec -it ai_recruitment_backend npm run db:seed
```

---

## 4. Lưu ý `host.docker.internal` cho Ollama

- Ollama chạy trực tiếp trên máy host tại cổng `11434`.
- Trong `docker/docker-compose.yml`, service `backend` đã được cấu hình:
  - `OLLAMA_BASE_URL=http://host.docker.internal:11434`
  - `extra_hosts: ["host.docker.internal:host-gateway"]`
- Nhờ cấu hình này, container backend gọi được Ollama trên máy host (Windows/macOS/Linux). Đảm bảo Ollama đang chạy trên host trước khi gọi các API `/api/ai/*`.

---

[Quay lại Mục lục](./README.md)
