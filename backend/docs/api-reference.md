# API Reference

- **Base URL:** `http://localhost:8080/api`
- **Swagger UI:** [http://localhost:8080/docs](http://localhost:8080/docs)
- **Xác thực:** Truyền `Authorization: Bearer <accessToken>` trong header; `refresh_token` được lưu và gửi tự động qua `httpOnly` cookie (`path: /api/auth`).
- **Format thành công (`TransformInterceptor`):**
  ```json
  { "success": true, "data": {}, "timestamp": "2026-12-28T06:00:00.000Z" }
  ```
  *(Riêng `GET /api/candidate/cvs/:id/download` trả `StreamableFile` trực tiếp.)*
- **Format lỗi (`AllExceptionsFilter`):**
  ```json
  { "statusCode": 400, "message": "...", "timestamp": "2026-12-28T06:00:00.000Z", "path": "/api/..." }
  ```

---

## 1. Monitoring (`/api/health`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Kiểm tra kết nối PostgreSQL (`SELECT 1`) |

---

## 2. Auth (`/api/auth`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Đăng ký `CANDIDATE` hoặc `RECRUITER`, gửi email xác thực |
| `POST` | `/api/auth/verify-email` | Public | Xác thực email bằng token |
| `POST` | `/api/auth/login` | Public | Đăng nhập, trả `accessToken` + set cookie `refresh_token` |
| `POST` | `/api/auth/refresh` | Cookie | Rotation `refresh_token` từ cookie, cấp `accessToken` mới |
| `POST` | `/api/auth/forgot-password` | Public | Yêu cầu gửi email token đặt lại mật khẩu |
| `POST` | `/api/auth/reset-password` | Public | Đặt lại mật khẩu mới bằng reset token |
| `PUT` | `/api/auth/change-password` | Authenticated | Đổi mật khẩu (thu hồi toàn bộ refresh token) |
| `GET` | `/api/auth/me` | Authenticated | Lấy thông tin tài khoản hiện tại |
| `POST` | `/api/auth/logout` | Authenticated | Thu hồi refresh cookie và blacklist `accessToken` |
| `GET` | `/api/auth/google` | Public | Chuyển hướng sang Google OAuth2 |
| `GET` | `/api/auth/google/callback` | Public | Callback Google OAuth2, set cookie và redirect về frontend |

---

## 3. Candidate (`/api/candidate`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/candidate/profile` | `CANDIDATE` | Xem hồ sơ cá nhân |
| `PUT` | `/api/candidate/profile` | `CANDIDATE` | Tạo/cập nhật hồ sơ cá nhân |
| `GET` | `/api/candidate/skills` | `CANDIDATE` | Danh sách kỹ năng |
| `POST` | `/api/candidate/skills` | `CANDIDATE` | Thêm kỹ năng |
| `PUT` | `/api/candidate/skills/:id` | `CANDIDATE` | Cập nhật kỹ năng (CASL ownership) |
| `DELETE` | `/api/candidate/skills/:id` | `CANDIDATE` | Xóa kỹ năng (CASL ownership) |
| `GET` | `/api/candidate/experiences` | `CANDIDATE` | Danh sách kinh nghiệm |
| `POST` | `/api/candidate/experiences` | `CANDIDATE` | Thêm kinh nghiệm |
| `PUT` | `/api/candidate/experiences/:id` | `CANDIDATE` | Cập nhật kinh nghiệm (CASL ownership) |
| `DELETE` | `/api/candidate/experiences/:id` | `CANDIDATE` | Xóa kinh nghiệm (CASL ownership) |
| `GET` | `/api/candidate/educations` | `CANDIDATE` | Danh sách học vấn |
| `POST` | `/api/candidate/educations` | `CANDIDATE` | Thêm học vấn |
| `PUT` | `/api/candidate/educations/:id` | `CANDIDATE` | Cập nhật học vấn (CASL ownership) |
| `DELETE` | `/api/candidate/educations/:id` | `CANDIDATE` | Xóa học vấn (CASL ownership) |
| `GET` | `/api/candidate/certificates` | `CANDIDATE` | Danh sách chứng chỉ |
| `POST` | `/api/candidate/certificates` | `CANDIDATE` | Thêm chứng chỉ |
| `PUT` | `/api/candidate/certificates/:id` | `CANDIDATE` | Cập nhật chứng chỉ (CASL ownership) |
| `DELETE` | `/api/candidate/certificates/:id` | `CANDIDATE` | Xóa chứng chỉ (CASL ownership) |
| `POST` | `/api/candidate/cvs` | `CANDIDATE` | Upload CV (`.pdf`, `.docx`, tối đa 10MB) |
| `GET` | `/api/candidate/cvs` | `CANDIDATE` | Danh sách CV đã upload |
| `PUT` | `/api/candidate/cvs/:id/default` | `CANDIDATE` | Đặt CV mặc định (CASL ownership) |
| `DELETE` | `/api/candidate/cvs/:id` | `CANDIDATE` | Xóa CV và file trên đĩa (CASL ownership) |
| `GET` | `/api/candidate/cvs/:id/download` | `CANDIDATE`, `ADMIN` | Tải file CV (CASL ownership / Admin) |
| `GET` | `/api/candidate/ai-history` | `CANDIDATE` | Xem lịch sử phân tích AI của CV |

---

## 4. Companies (`/api/companies`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/companies` | Public | Danh sách công ty `VERIFIED` (phân trang, tìm kiếm) |
| `GET` | `/api/companies/me` | `RECRUITER` | Xem công ty của recruiter hiện tại |
| `GET` | `/api/companies/admin` | `ADMIN` | Danh sách tất cả công ty (mọi trạng thái) |
| `GET` | `/api/companies/:id` | Public | Chi tiết công ty `VERIFIED` |
| `POST` | `/api/companies` | `RECRUITER` | Đăng ký công ty mới (`PENDING`) |
| `PUT` | `/api/companies/:id` | `RECRUITER` | Cập nhật thông tin công ty (CASL) |
| `POST` | `/api/companies/:id/logo` | `RECRUITER` | Upload logo (`.png`, `.jpg`, `.jpeg`, tối đa 2MB) |
| `GET` | `/api/companies/:id/recruiters` | `RECRUITER`, `ADMIN` | Danh sách recruiter thuộc công ty |
| `POST` | `/api/companies/:id/recruiters` | `RECRUITER`, `ADMIN` | Thêm recruiter vào công ty theo email |
| `DELETE` | `/api/companies/:id/recruiters/:userId` | `RECRUITER`, `ADMIN` | Xóa recruiter khỏi công ty (trừ người cuối cùng) |
| `POST` | `/api/companies/:id/verify` | `ADMIN` | Xác thực công ty (`VERIFIED`) |
| `POST` | `/api/companies/:id/reject` | `ADMIN` | Từ chối công ty (`REJECTED`) kèm lý do |

---

## 5. Jobs (`/api/jobs`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/jobs` | Public | Tìm kiếm/lọc tin `APPROVED`, còn hạn, công ty không khóa |
| `GET` | `/api/jobs/me` | `RECRUITER` | Danh sách tin của công ty mình |
| `GET` | `/api/jobs/me/:id` | `RECRUITER` | Chi tiết tin của công ty mình (CASL) |
| `GET` | `/api/jobs/admin` | `ADMIN` | Danh sách tất cả tin (mọi trạng thái) |
| `GET` | `/api/jobs/:id` | Public | Chi tiết tin `APPROVED` còn hạn |
| `POST` | `/api/jobs` | `RECRUITER` | Tạo tin tuyển dụng (`DRAFT`) kèm `JobSkill` |
| `PUT` | `/api/jobs/:id` | `RECRUITER` | Cập nhật tin (`APPROVED` sẽ reset về `DRAFT`) |
| `POST` | `/api/jobs/:id/submit` | `RECRUITER` | Gửi duyệt tin (`DRAFT` → `PENDING`) |
| `POST` | `/api/jobs/:id/archive` | `RECRUITER` | Lưu trữ tin (`ARCHIVED`) |
| `DELETE` | `/api/jobs/:id` | `RECRUITER` | Xóa mềm tin (chuyển `ARCHIVED`) |
| `POST` | `/api/jobs/:id/approve` | `ADMIN` | Duyệt tin `PENDING` → `APPROVED` |
| `POST` | `/api/jobs/:id/reject` | `ADMIN` | Từ chối tin `PENDING` → `REJECTED` kèm lý do |

---

## 6. Applications (`/api/applications`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/applications` | `CANDIDATE` | Ứng tuyển vào job `APPROVED` còn hạn |
| `GET` | `/api/applications/my` | `CANDIDATE` | Danh sách đơn ứng tuyển của bản thân |
| `GET` | `/api/applications/my/:id` | `CANDIDATE` | Chi tiết đơn ứng tuyển và lịch sử trạng thái |
| `POST` | `/api/applications/:id/withdraw` | `CANDIDATE` | Rút đơn (khi còn `SUBMITTED` hoặc `REVIEWING`) |
| `GET` | `/api/applications/job/:jobId` | `RECRUITER` | Danh sách ứng viên của một job |
| `GET` | `/api/applications/:id` | `RECRUITER` | Chi tiết đơn ứng tuyển (kèm notes nội bộ, phỏng vấn) |
| `PUT` | `/api/applications/:id/status` | `RECRUITER` | Đổi trạng thái ứng tuyển và ghi lịch sử |
| `POST` | `/api/applications/:id/notes` | `RECRUITER` | Thêm ghi chú nội bộ |
| `GET` | `/api/applications/:id/notes` | `RECRUITER` | Xem danh sách ghi chú nội bộ |
| `POST` | `/api/applications/:id/interviews` | `RECRUITER` | Đặt lịch phỏng vấn |
| `GET` | `/api/applications/:id/interviews` | `RECRUITER` | Danh sách lịch phỏng vấn |
| `GET` | `/api/applications/:id/history` | `RECRUITER` | Lịch sử thay đổi trạng thái |

---

## 7. Notifications (`/api/notifications`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Authenticated | Danh sách thông báo của user hiện tại |
| `PUT` | `/api/notifications/read-all` | Authenticated | Đánh dấu tất cả thông báo đã đọc |
| `PUT` | `/api/notifications/:id/read` | Authenticated | Đánh dấu một thông báo đã đọc |

---

## 8. AI (`/api/ai`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/cv/:cvId/analyze` | `CANDIDATE` | Trích xuất thông tin cấu trúc từ CV |
| `POST` | `/api/ai/cv/:cvId/evaluate` | `CANDIDATE` | Chấm điểm và gợi ý cải thiện CV |
| `GET` | `/api/ai/jobs/suggest` | `CANDIDATE` | Gợi ý việc làm phù hợp với kỹ năng/kinh nghiệm |
| `POST` | `/api/ai/job/:jobId/parse` | `RECRUITER` | Phân tích cấu trúc yêu cầu từ JD |
| `POST` | `/api/ai/match` | `RECRUITER` | So sánh và chấm điểm mức độ khớp CV–JD |
| `GET` | `/api/ai/match/ranking` | `RECRUITER` | Xếp hạng ứng viên của job (cache Redis TTL 1h) |

---

## 9. Admin (`/api/admin`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/users` | `ADMIN` | Danh sách user (lọc `role`, `status`, `keyword`) |
| `GET` | `/api/admin/users/:id` | `ADMIN` | Chi tiết user (ẩn `passwordHash`, `refreshTokens`) |
| `PUT` | `/api/admin/users/:id/lock` | `ADMIN` | Khóa tài khoản (chặn tự khóa chính mình) |
| `PUT` | `/api/admin/users/:id/unlock` | `ADMIN` | Mở khóa tài khoản |
| `GET` | `/api/admin/companies` | `ADMIN` | Danh sách doanh nghiệp |
| `PUT` | `/api/admin/companies/:id/verify` | `ADMIN` | Xác thực doanh nghiệp (`VERIFIED`) |
| `PUT` | `/api/admin/companies/:id/reject` | `ADMIN` | Từ chối doanh nghiệp (`REJECTED`) |
| `PUT` | `/api/admin/companies/:id/lock` | `ADMIN` | Khóa doanh nghiệp vi phạm (`isLocked = true`) |
| `GET` | `/api/admin/jobs` | `ADMIN` | Danh sách tin tuyển dụng |
| `PUT` | `/api/admin/jobs/:id/approve` | `ADMIN` | Duyệt tin `PENDING` → `APPROVED` |
| `PUT` | `/api/admin/jobs/:id/reject` | `ADMIN` | Từ chối tin `PENDING` → `REJECTED` |
| `PUT` | `/api/admin/jobs/:id/hide` | `ADMIN` | Ẩn tin `APPROVED` → `ARCHIVED` |
| `GET` | `/api/admin/dashboard` | `ADMIN` | Số liệu thống kê tổng quan, AI usage, 30 ngày gần nhất |

---

[Quay lại Mục lục](./README.md)
