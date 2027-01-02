# Danh sách Chức năng đã hoàn thiện

Tài liệu tổng hợp các chức năng đã triển khai trên cả Backend và Frontend, phân chia theo từng vai trò và phân hệ AI.

## 1. Phân hệ Xác thực & Bảo mật chung

- Đăng ký tài khoản (Candidate / Recruiter) kèm gửi mã xác thực 6 số qua email SMTP (`POST /api/auth/register`, `verify-email`, `resend-verify-email`).
- Đăng nhập email/mật khẩu và đăng nhập nhanh qua **Google OAuth 2.0**.
- Cơ chế **Access Token (RAM) + Refresh Token (`httpOnly` cookie)** có rotation và Redis Access Token Blacklist khi đăng xuất.
- Quên mật khẩu, đặt lại mật khẩu qua email và đổi mật khẩu khi đã đăng nhập.
- Phân quyền kết hợp **RBAC (`@Roles`)** và **ABAC/Ownership (`CASL`)**, kiểm soát rate-limit qua Redis.

## 2. Phân hệ Candidate (Ứng viên)

- **Hồ sơ cá nhân:** Cập nhật thông tin cơ bản, kỹ năng (`level`), kinh nghiệm làm việc, học vấn, chứng chỉ và dự án cá nhân (`CandidateProject`).
- **Quản lý CV:** Tải lên CV `.pdf`/`.docx` (tối đa 10MB, sửa lỗi tên file tiếng Việt UTF-8), đặt CV mặc định, tải xuống hoặc xóa CV.
- **Tìm việc & Ứng tuyển:** Tìm kiếm/lọc tin tuyển dụng công khai (từ khóa, địa điểm, mức lương, kinh nghiệm, hình thức làm việc); ứng tuyển bằng CV snapshot; rút hồ sơ (`WITHDRAWN`) và ứng tuyển lại nếu cần.
- **Theo dõi tiến trình:** Xem danh sách và chi tiết đơn ứng tuyển, lịch sử đổi trạng thái, lịch phỏng vấn (hiển thị link họp trực tuyến click được) và thông báo in-app.

## 3. Phân hệ Recruiter (Nhà tuyển dụng)

- **Quản lý Doanh nghiệp:** Đăng ký hồ sơ doanh nghiệp, tải lên logo công ty, mời thêm hoặc xóa thành viên Recruiter trong cùng công ty.
- **Quản lý Tin tuyển dụng:** Tạo tin (`DRAFT`), chỉnh sửa, gửi duyệt (`PENDING`), lưu trữ (`ARCHIVE`), quản lý kỹ năng yêu cầu (`JobSkill`) và kiểm tra deadline hợp lệ (không ở quá khứ).
- **Quản lý Ứng viên & Phỏng vấn:** Xem danh sách ứng viên theo từng job, xem chi tiết hồ sơ + tải CV đã nộp, chuyển trạng thái ứng tuyển (gửi email thông báo tự động cho ứng viên), ghi chú nội bộ (`InternalNote`), tạo/sửa/xóa lịch phỏng vấn (validate thời gian tương lai + gửi email).

## 4. Phân hệ AI (Ollama – `qwen3:4b-instruct`)

- **Dành cho Candidate:**
  - Phân tích nội dung CV (`POST /api/ai/cv/:cvId/analyze`).
  - Đánh giá chất lượng CV & gợi ý cải thiện (`POST /api/ai/cv/:cvId/evaluate`).
  - Gợi ý việc làm phù hợp dựa trên CV/Hồ sơ (`GET /api/ai/jobs/suggest`).
- **Dành cho Recruiter:**
  - Phân tích yêu cầu JD (`POST /api/ai/job/:jobId/parse`).
  - Đánh giá mức độ phù hợp giữa CV và Job (`POST /api/ai/match`).
  - Bảng xếp hạng ứng viên theo job có cache Redis (`GET /api/ai/match/ranking`) và xem lại kết quả phân tích/đánh giá CV của ứng viên (`GET /api/ai/cv/:cvId/analysis`).

## 5. Phân hệ Administrator (Quản trị viên)

- **Dashboard thống kê (`/admin/dashboard`):** 8 thẻ số liệu điều hướng nhanh, biểu đồ ứng tuyển 30 ngày (Recharts), phân bố trạng thái đơn/tin, thống kê lượt gọi AI và 10 hoạt động mới nhất.
- **Quản lý người dùng (`/admin/users`):** Lọc theo vai trò/trạng thái/email, khóa & mở khóa tài khoản (chặn tự khóa chính mình).
- **Quản lý doanh nghiệp (`/admin/companies`):** Duyệt xác thực (`VERIFIED`), từ chối (`REJECTED` kèm lý do) và khóa doanh nghiệp vi phạm (tự động ẩn các job của công ty bị khóa).
- **Kiểm duyệt tin tuyển dụng (`/admin/jobs`):** Duyệt tin (`APPROVED`), từ chối (`REJECTED` kèm lý do) và ẩn tin vi phạm (`ARCHIVED`).
- **Giám sát đơn ứng tuyển (`/admin/applications`):** Theo dõi toàn bộ hồ sơ ứng tuyển, lịch sử trạng thái và lịch phỏng vấn.

---

[← Quay lại Mục lục tài liệu](./README.md)
