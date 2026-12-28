# Kiến trúc hệ thống

## 1. Sơ đồ tổng thể

```text
+--------+      HTTPS / Cookie       +--------------+      REST API (/api/*)      +------------------+
| Client | ------------------------> | Next.js BFF  | --------------------------> |  NestJS Backend  |
+--------+                           +--------------+                             +------------------+
                                                                                     |      |      |
                                                      +------------------------------+      |      +------------------------------+
                                                      v                                     v                                     v
                                            +-------------------+                 +-------------------+                 +-------------------+
                                            |   PostgreSQL 15   |                 |      Redis 7      |                 |   Ollama (Local)  |
                                            | (Prisma 7 / UUID) |                 | (RateLimit/Cache/ |                 |  (qwen3:4b / LLM) |
                                            +-------------------+                 |  AccessBlacklist) |                 +-------------------+
                                                                                  +-------------------+
```

---

## 2. Cấu trúc thư mục `src/`

- `src/common/`: Thành phần dùng chung toàn ứng dụng (`decorators/current-user.decorator.ts`, `decorators/roles.decorator.ts`, `configs/app.config.ts`, `filters/all-exceptions.filter.ts`, `interceptors/transform.interceptor.ts`, `middleware/logger.middleware.ts`).
- `src/core/`: Guards xác thực & phân quyền (`guards/jwt-auth.guard.ts`, `guards/roles.guard.ts`) và phân quyền theo ownership bằng CASL (`security/casl/`).
- `src/infrastructure/`: Kết nối hạ tầng dùng chung (`prisma/` với `@prisma/adapter-pg`, `redis/` kèm `rate-limit/`).
- `src/monitoring/`: Kiểm tra trạng thái hệ thống (`health/health.controller.ts` — `GET /api/health`).
- `src/modules/`: Các module nghiệp vụ độc lập; riêng `MailService` nằm trong `src/modules/auth/services/mail.service.ts`.
- `src/generated/prisma/`: Prisma Client sinh tự động (CommonJS).

---

## 3. Vai trò từng Module nghiệp vụ

| Module | Vai trò chính |
| :--- | :--- |
| `auth` | Đăng ký, xác thực email (SMTP), đăng nhập JWT, rotation refresh token qua `httpOnly` cookie, Redis blacklist khi logout, quên/đổi mật khẩu và Google OAuth2. |
| `candidate` | Quản lý hồ sơ ứng viên, kỹ năng, kinh nghiệm, học vấn, chứng chỉ, upload/quản lý/tải CV (`.pdf`, `.docx`) và xem lịch sử phân tích AI của CV. |
| `company` | Đăng ký doanh nghiệp (`PENDING`), cập nhật thông tin, upload logo, quản lý danh sách recruiter thuộc công ty và luồng Admin xác thực/từ chối. |
| `job` | Đăng tin tuyển dụng (`DRAFT` → `PENDING` → `APPROVED`/`REJECTED`), tìm kiếm/lọc tin công khai và cron job mỗi giờ tự động chuyển tin quá hạn sang `EXPIRED`. |
| `application` | Ứng tuyển vào tin `APPROVED`, rút đơn, cập nhật trạng thái kèm `ApplicationStatusHistory`, ghi chú nội bộ (chỉ Recruiter xem) và đặt lịch phỏng vấn. |
| `notification` | Tạo thông báo nội bộ cho các sự kiện ứng tuyển/phỏng vấn và cung cấp API xem danh sách, đánh dấu đã đọc cho từng user. |
| `ai` | Trích xuất text từ PDF/DOCX, gọi Ollama phân tích/đánh giá CV, gợi ý việc làm, phân tích JD, chấm điểm matching CV-Job và xếp hạng ứng viên (cache Redis). |
| `admin` | Quản lý tài khoản (khóa/mở khóa), quản lý & khóa doanh nghiệp, kiểm duyệt tin tuyển dụng và tổng hợp số liệu Dashboard thống kê. |

---

## 4. Các luồng nghiệp vụ chính

1. **Đăng ký & Đăng nhập:** `POST /api/auth/register` tạo user và gửi email xác thực qua SMTP; `POST /api/auth/login` trả `accessToken` trong body và lưu `refresh_token` vào `httpOnly` cookie (đồng thời lưu DB `refresh_tokens`).
2. **Ứng tuyển & Theo dõi:** Candidate upload CV → `POST /api/applications` (kiểm tra job `APPROVED` còn hạn, chống trùng `jobId + candidateId`, kiểm tra quyền sở hữu CV) → ghi `ApplicationStatusHistory` và gửi thông báo cho Recruiter.
3. **AI Phân tích CV & Matching:** Candidate gọi `POST /api/ai/cv/:cvId/analyze` hoặc `evaluate`; Recruiter gọi `POST /api/ai/match` hoặc `GET /api/ai/match/ranking`. Kết quả JSON lưu vào `ai_analysis_histories` và **không** tự động đổi trạng thái `Application`.
4. **Kiểm duyệt Job (Admin):** Recruiter tạo job (`DRAFT`) → `POST /api/jobs/:id/submit` (`PENDING`) → Admin duyệt (`APPROVED`) hoặc từ chối (`REJECTED` kèm lý do). Chỉ job `APPROVED` của công ty chưa bị khóa mới hiển thị public.

---

[Quay lại Mục lục](./README.md)
