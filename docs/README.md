# Tài liệu Tổng hợp – AI Recruitment Platform

Thư mục này chứa tài liệu tổng hợp kiến trúc, chức năng, API và hướng dẫn triển khai cho toàn bộ hệ thống **AI Recruitment Platform** (Frontend Next.js + Backend NestJS + PostgreSQL + Redis + Ollama).

## Mục lục tài liệu chính

| Tài liệu | Mô tả | Liên kết |
| --- | --- | --- |
| Tổng quan hệ thống | Kiến trúc BFF, các thành phần và 3 vai trò chính | [overview.md](./overview.md) |
| Danh sách chức năng | Chi tiết chức năng theo Candidate, Recruiter, Admin & AI | [features.md](./features.md) |
| Tóm tắt API | Bảng tổng hợp các endpoint Backend theo module | [api-summary.md](./api-summary.md) |
| Hướng dẫn triển khai | Chạy Docker Compose full-stack, chạy local & dữ liệu seed | [deployment.md](./deployment.md) |
| Xử lý sự cố | Các lỗi thường gặp (port, Docker, Ollama, OAuth, SMTP, Redis) | [troubleshooting.md](./troubleshooting.md) |

## Tài liệu chi tiết từng phân hệ

- **Frontend:** [frontend/README.md](../frontend/README.md)
- **Backend (Entry point):** [backend/README.md](../backend/README.md)
- **Backend Docs chi tiết:**
  - [Kiến trúc Backend](../backend/docs/architecture.md)
  - [Cài đặt môi trường Backend](../backend/docs/setup.md)
  - [Docker Backend](../backend/docs/docker.md)
  - [API Reference chi tiết](../backend/docs/api-reference.md)
  - [Thiết kế Cơ sở dữ liệu](../backend/docs/database.md)
  - [Xác thực & Bảo mật](../backend/docs/auth-security.md)
  - [Module AI (Ollama)](../backend/docs/ai-module.md)
- **Cấu hình Docker Compose:** [docker/docker-compose.yml](../docker/docker-compose.yml)
