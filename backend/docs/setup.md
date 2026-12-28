# Cài đặt môi trường (Local)

## 1. Yêu cầu hệ thống

- **Node.js:** `>= 24` và `npm`
- **Docker Desktop** (chạy PostgreSQL 15 và Redis 7)
- **Ollama** (chạy model LLM local)

---

## 2. Các bước cài đặt Local

```bash
# 1. Di chuyển vào thư mục backend và cài đặt packages
cd backend
npm install

# 2. Tạo file .env từ mẫu
cp .env.example .env

# 3. Khởi động PostgreSQL và Redis bằng Docker
docker compose -f ../docker/docker-compose.yml up -d postgres redis

# 4. Sinh Prisma Client, chạy migration và seed dữ liệu mẫu
npx prisma generate
npx prisma migrate dev
npx prisma db seed

# 5. Khởi chạy server chế độ development
npm run start:dev
```

---

## 3. Giải thích các biến trong `.env`

| Tên biến | Ý nghĩa | Ví dụ |
| :--- | :--- | :--- |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL | `postgresql://postgres:123456@localhost:5433/ai_recruitment?schema=public` |
| `PORT` | Cổng chạy ứng dụng NestJS | `8080` |
| `NODE_ENV` | Môi trường chạy | `development` |
| `CORS_ORIGIN` | Danh sách origin được phép gọi API (cách nhau dấu `,`) | `http://localhost:3000` |
| `FRONTEND_URL` | URL frontend dùng cho link email & redirect OAuth | `http://localhost:3000` |
| `JWT_ACCESS_SECRET` | Secret ký Access Token | `your-access-secret` |
| `JWT_REFRESH_SECRET` | Secret ký Refresh Token | `your-refresh-secret` |
| `JWT_ACCESS_EXPIRES` | Thời hạn Access Token | `15m` |
| `JWT_REFRESH_EXPIRES` | Thời hạn Refresh Token | `7d` |
| `GOOGLE_CLIENT_ID` | Client ID từ Google Cloud Console | `xxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Client Secret từ Google Cloud Console | `GOCSPX-xxx` |
| `GOOGLE_CALLBACK_URL` | URL callback sau khi đăng nhập Google | `http://localhost:8080/api/auth/google/callback` |
| `SMTP_HOST` | Máy chủ SMTP gửi email | `smtp.gmail.com` |
| `SMTP_PORT` | Cổng SMTP (STARTTLS) | `587` |
| `SMTP_USER` | Tài khoản email gửi | `your-email@gmail.com` |
| `SMTP_PASS` | App Password của Gmail | `xxxx xxxx xxxx xxxx` |
| `SMTP_FROM_EMAIL` | Địa chỉ email người gửi | `your-email@gmail.com` |
| `SMTP_FROM_NAME` | Tên hiển thị người gửi | `AI Recruitment Platform` |
| `REDIS_HOST` | Host máy chủ Redis | `localhost` |
| `REDIS_PORT` | Cổng Redis | `6379` |
| `REDIS_PASSWORD` | Mật khẩu Redis (để trống nếu không đặt) | *(trống)* |
| `THROTTLE_TTL` | Cửa sổ thời gian rate limit (giây) | `60` |
| `THROTTLE_LIMIT` | Số request tối đa mỗi route/IP trong `THROTTLE_TTL` | `100` |
| `AI_PROVIDER` | Nhà cung cấp AI (chỉ hỗ trợ `ollama`) | `ollama` |
| `OLLAMA_BASE_URL` | URL API của Ollama | `http://localhost:11434` |
| `OLLAMA_MODEL` | Tên model Ollama sử dụng | `qwen3:4b-instruct` |

---

## 4. Cài đặt Ollama & Model

1. Tải và cài đặt Ollama từ trang chủ [ollama.com](https://ollama.com).
2. Tải model khuyến nghị (nhanh hơn trên CPU vì không sinh bước suy luận dài):
   ```bash
   ollama pull qwen3:4b-instruct
   ```
   *(Hoặc `ollama pull qwen3:4b` nếu dùng `OLLAMA_MODEL=qwen3:4b`.)*
3. Kiểm tra model đã sẵn sàng:
   ```bash
   ollama list
   ```

---

## 5. Tạo App Password Gmail cho SMTP

1. Truy cập tài khoản Google → **Bảo mật (Security)**.
2. Bật **Xác minh 2 bước (2-Step Verification)**.
3. Tìm mục **Mật khẩu ứng dụng (App passwords)**, tạo mật khẩu mới cho ứng dụng (ví dụ `AI Recruitment`).
4. Copy chuỗi 16 ký tự dán vào `SMTP_PASS` trong `.env`.

---

## 6. Cấu hình Google OAuth2

1. Truy cập [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**.
2. Tạo **OAuth 2.0 Client ID** loại **Web application**.
3. Trong mục **Authorized redirect URIs**, thêm chính xác:
   `http://localhost:8080/api/auth/google/callback`
4. Copy `Client ID` và `Client Secret` vào `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env`.

---

[Quay lại Mục lục](./README.md)
