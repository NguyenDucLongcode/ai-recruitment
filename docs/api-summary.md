# Tóm tắt API Backend – AI Recruitment Platform

Toàn bộ API Backend có prefix `/api` và tài liệu Swagger tại `/docs` (ví dụ `http://localhost:8080/docs`). Phía trình duyệt truy cập thông qua Next.js BFF (`/api/bff/*`).

Chi tiết schema request/response từng endpoint xem tại [backend/docs/api-reference.md](../backend/docs/api-reference.md).

## 1. Health & Auth (`/api/health`, `/api/auth`)

| Method | Path | Quyền | Mô tả ngắn |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Kiểm tra trạng thái service và kết nối PostgreSQL |
| POST | `/api/auth/register` | Public | Đăng ký tài khoản Candidate hoặc Recruiter |
| POST | `/api/auth/verify-email` | Public | Xác thực email bằng mã 6 số |
| POST | `/api/auth/resend-verify-email` | Public | Gửi lại mã xác thực 6 số |
| POST | `/api/auth/login` | Public | Đăng nhập, trả `accessToken` và set cookie `refresh_token` |
| POST | `/api/auth/refresh` | Public (Cookie) | Làm mới `accessToken` và rotation `refresh_token` |
| POST | `/api/auth/logout` | Authenticated | Thu hồi `refresh_token` và đưa `accessToken` vào blacklist Redis |
| GET | `/api/auth/me` | Authenticated | Lấy thông tin tài khoản hiện tại |
| PUT | `/api/auth/change-password` | Authenticated | Đổi mật khẩu |
| POST | `/api/auth/forgot-password` | Public | Gửi token đặt lại mật khẩu qua email |
| POST | `/api/auth/reset-password` | Public | Đặt lại mật khẩu mới |
| GET | `/api/auth/google` | Public | Khởi tạo đăng nhập Google OAuth 2.0 |
| GET | `/api/auth/google/callback` | Public | Callback Google OAuth, chuyển hướng về Frontend |

## 2. Candidate (`/api/candidate`)

| Method | Path | Quyền | Mô tả ngắn |
| --- | --- | --- | --- |
| GET / PUT | `/api/candidate/profile` | `CANDIDATE` | Xem / cập nhật hồ sơ cá nhân |
| GET / POST / PUT / DELETE | `/api/candidate/skills` (`/:id`) | `CANDIDATE` | Quản lý kỹ năng (CASL ownership) |
| GET / POST / PUT / DELETE | `/api/candidate/experiences` (`/:id`) | `CANDIDATE` | Quản lý kinh nghiệm làm việc |
| GET / POST / PUT / DELETE | `/api/candidate/educations` (`/:id`) | `CANDIDATE` | Quản lý học vấn |
| GET / POST / PUT / DELETE | `/api/candidate/certificates` (`/:id`) | `CANDIDATE` | Quản lý chứng chỉ |
| GET / POST / PUT / DELETE | `/api/candidate/projects` (`/:id`) | `CANDIDATE` | Quản lý dự án cá nhân |
| POST / GET | `/api/candidate/cvs` | `CANDIDATE` | Upload CV (`.pdf`/`.docx`) / liệt kê CV |
| PUT | `/api/candidate/cvs/:id/default` | `CANDIDATE` | Đặt CV mặc định |
| GET / DELETE | `/api/candidate/cvs/:id` (`/download`) | `CANDIDATE` | Tải xuống / xóa CV |

## 3. Company & Job (`/api/companies`, `/api/jobs`)

| Method | Path | Quyền | Mô tả ngắn |
| --- | --- | --- | --- |
| GET | `/api/companies`, `/api/companies/:id` | Public | Danh sách và chi tiết công ty đã xác minh |
| GET | `/api/companies/:id/logo` | Public | Phục vụ ảnh logo công ty |
| POST / GET / PUT | `/api/companies`, `/me`, `/:id` | `RECRUITER` | Đăng ký, xem, cập nhật công ty của mình |
| POST | `/api/companies/:id/logo` | `RECRUITER` | Upload logo công ty (`.png`/`.jpg`/`.jpeg`, tối đa 2MB) |
| GET / POST / DELETE | `/api/companies/:id/recruiters` (`/:userId`) | `RECRUITER` / `ADMIN` | Quản lý nhân sự recruiter trong công ty |
| GET | `/api/jobs`, `/api/jobs/:id` | Public | Tìm kiếm & xem chi tiết tin tuyển dụng `APPROVED` còn hạn |
| POST / GET / PUT | `/api/jobs`, `/me`, `/me/:id`, `/:id` | `RECRUITER` | Tạo, xem, sửa tin tuyển dụng của công ty |
| POST | `/api/jobs/:id/submit`, `/archive` | `RECRUITER` | Gửi duyệt tin (`PENDING`) hoặc lưu trữ (`ARCHIVED`) |

## 4. Application & Notification (`/api/applications`, `/api/notifications`)

| Method | Path | Quyền | Mô tả ngắn |
| --- | --- | --- | --- |
| POST | `/api/applications` | `CANDIDATE` | Ứng tuyển (hoặc ứng tuyển lại sau `WITHDRAWN`) |
| GET | `/api/applications/my`, `/my/:id` | `CANDIDATE` | Danh sách và chi tiết đơn ứng tuyển của tôi |
| POST | `/api/applications/:id/withdraw` | `CANDIDATE` | Rút đơn ứng tuyển |
| GET | `/api/applications/job/:jobId`, `/:id` | `RECRUITER` | Danh sách ứng viên theo job và chi tiết hồ sơ ứng viên |
| PUT | `/api/applications/:id/status` | `RECRUITER` | Đổi trạng thái ứng tuyển (gửi email + notification) |
| POST / GET | `/api/applications/:id/notes` | `RECRUITER` | Thêm / xem ghi chú nội bộ |
| POST / PUT / DELETE | `/api/applications/:id/interviews` (`/:interviewId`) | `RECRUITER` | Tạo / sửa / xóa lịch phỏng vấn (gửi email thông báo) |
| GET / PATCH | `/api/notifications` (`/:id/read`, `/read-all`) | Authenticated | Xem thông báo và đánh dấu đã đọc |

## 5. AI (`/api/ai`) & Admin (`/api/admin`)

| Method | Path | Quyền | Mô tả ngắn |
| --- | --- | --- | --- |
| POST | `/api/ai/cv/:cvId/analyze` | `CANDIDATE` | Phân tích thông tin từ CV |
| POST | `/api/ai/cv/:cvId/evaluate` | `CANDIDATE` | Đánh giá chất lượng CV |
| GET | `/api/ai/jobs/suggest` | `CANDIDATE` | Gợi ý việc làm phù hợp theo CV/hồ sơ |
| POST | `/api/ai/job/:jobId/parse` | `RECRUITER` | Trích xuất cấu trúc JD |
| POST | `/api/ai/match` | `RECRUITER` | Chấm điểm & giải thích mức độ khớp CV–Job |
| GET | `/api/ai/match/ranking` | `RECRUITER` | Bảng xếp hạng ứng viên theo job (cache Redis) |
| GET | `/api/ai/cv/:cvId/analysis` | `RECRUITER` / `CANDIDATE` | Xem kết quả phân tích/đánh giá CV đã lưu |
| GET | `/api/admin/dashboard` | `ADMIN` | Thống kê hệ thống, biểu đồ 30 ngày, hoạt động gần đây |
| GET / PUT | `/api/admin/users` (`/:id`, `/:id/lock`, `/:id/unlock`) | `ADMIN` | Quản lý & khóa/mở khóa tài khoản |
| GET / PUT | `/api/admin/companies` (`/:id/verify`, `/reject`, `/lock`) | `ADMIN` | Xác minh, từ chối, khóa doanh nghiệp |
| GET / PUT | `/api/admin/jobs` (`/:id/approve`, `/reject`, `/hide`) | `ADMIN` | Kiểm duyệt, từ chối, ẩn tin tuyển dụng |
| GET | `/api/admin/applications` (`/:id`) | `ADMIN` | Theo dõi toàn bộ đơn ứng tuyển và lịch sử chi tiết |

---

[← Quay lại Mục lục tài liệu](./README.md)
