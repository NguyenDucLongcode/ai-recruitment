# Tài liệu Backend – AI Recruitment Platform

Tổng hợp tài liệu kỹ thuật, hướng dẫn cài đặt, vận hành và tham chiếu API cho phần Backend.

| Tài liệu | Mô tả ngắn | Liên kết |
| :--- | :--- | :--- |
| Kiến trúc hệ thống | Sơ đồ tổng thể, cấu trúc `src/`, vai trò các module và luồng chính | [architecture.md](./architecture.md) |
| Cài đặt môi trường | Hướng dẫn cài đặt local, biến `.env`, Ollama, Gmail App Password, Google OAuth | [setup.md](./setup.md) |
| Chạy bằng Docker | Cấu trúc `docker-compose.yml`, lệnh build/up/logs, migrate & seed trong container | [docker.md](./docker.md) |
| API Reference | Danh sách toàn bộ endpoint theo module, format response và lỗi | [api-reference.md](./api-reference.md) |
| Cơ sở dữ liệu | Danh sách model Prisma, enum, quan hệ, UUID, migration và seed | [database.md](./database.md) |
| Xác thực & Bảo mật | JWT, refresh cookie, Redis blacklist, CASL, rate limit, Helmet, CORS, OAuth & SMTP | [auth-security.md](./auth-security.md) |
| Module AI | Cấu hình Ollama, danh sách endpoint AI, nguyên tắc kiểm soát và cache Redis | [ai-module.md](./ai-module.md) |
| Xử lý sự cố | Cách khắc phục các lỗi thường gặp (port, Docker, Ollama, Prisma, Redis, SMTP, OAuth) | [troubleshooting.md](./troubleshooting.md) |

---

[Quay lại README gốc](../README.md)
