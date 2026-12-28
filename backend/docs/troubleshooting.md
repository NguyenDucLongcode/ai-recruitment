# Xử lý sự cố thường gặp

## 1. Lỗi cổng `8080` đã bị chiếm (`EADDRINUSE: address already in use :::8080`)

Tìm PID đang chiếm cổng `8080` và tắt tiến trình (Windows PowerShell / CMD):
```powershell
netstat -ano | findstr :8080
taskkill /PID <PID> /F
```

---

## 2. Docker build context quá lớn (chứa `.claude`, `node_modules`, `dist`)

Tạo hoặc kiểm tra file `backend/.dockerignore` để loại trừ các thư mục không cần thiết khi build image:
```text
node_modules
dist
uploads
.env
.git
.claude
.agents
.windsurf
```

---

## 3. Ollama timeout 120s (`AI service unavailable: request timed out after 120s`)

- Model `qwen3:4b` có bước suy luận nội bộ nên có thể chậm trên CPU ở lần chạy đầu.
- **Cách khắc phục:**
  1. Preload model trước khi test:
     ```bash
     ollama run qwen3:4b "hi"
     ```
  2. Hoặc chuyển sang `qwen3:4b-instruct` trong `backend/.env`:
     ```env
     OLLAMA_MODEL=qwen3:4b-instruct
     ```

---

## 4. Prisma Migrate bị lệch schema hoặc lỗi migration cũ

Ở môi trường development (lưu ý lệnh reset sẽ xóa toàn bộ dữ liệu dev):
```bash
cd backend
npx prisma migrate reset --force
npx prisma generate
npx prisma db seed
```

---

## 5. Redis connection refused (`ECONNREFUSED 127.0.0.1:6379`)

Đảm bảo Docker Desktop đang chạy và container `ai_recruitment_redis` đã được khởi động:
```bash
docker compose -f docker/docker-compose.yml up -d redis
docker compose -f docker/docker-compose.yml ps
```

---

## 6. Gmail SMTP lỗi đăng nhập (`Invalid login` / `Username and Password not accepted`)

- Gmail không cho dùng mật khẩu tài khoản thông thường cho SMTP.
- Cần bật **Xác minh 2 bước (2-Step Verification)** và tạo **App Password** 16 ký tự để điền vào `SMTP_PASS` trong `backend/.env` (xem [setup.md](./setup.md)).

---

## 7. Google OAuth lỗi `redirect_uri_mismatch`

- Kiểm tra `GOOGLE_CALLBACK_URL` trong `backend/.env` phải khớp từng ký tự với **Authorized redirect URIs** trên Google Cloud Console:
  `http://localhost:8080/api/auth/google/callback`

---

[Quay lại Mục lục](./README.md)
