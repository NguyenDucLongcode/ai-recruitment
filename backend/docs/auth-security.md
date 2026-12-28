# Xác thực & Bảo mật

## 1. Luồng Access Token & Refresh Token Cookie

- **Access Token (JWT):** Thời hạn mặc định `15m` (`JWT_ACCESS_EXPIRES`), ký bằng `JWT_ACCESS_SECRET`. Payload gồm `{ sub: userId, email, role, jti }`. Client gửi qua header `Authorization: Bearer <accessToken>`.
- **Refresh Token (JWT + DB):** Thời hạn mặc định `7d` (`JWT_REFRESH_EXPIRES`), ký bằng `JWT_REFRESH_SECRET` và lưu trong bảng `refresh_tokens`.
- **HttpOnly Cookie:** `POST /api/auth/login` và `GET /api/auth/google/callback` đặt cookie `refresh_token` (`httpOnly: true`, `sameSite: 'lax'`, `path: '/api/auth'`), không trả `refreshToken` trong body JSON.
- **Rotation:** `POST /api/auth/refresh` đọc cookie `refresh_token`, kiểm tra chữ ký + trạng thái chưa bị `revokedAt` và chưa hết hạn trong DB, đánh dấu `revokedAt = now` cho token cũ, tạo token mới và set lại cookie.

---

## 2. Redis Blacklist khi Logout

- Khi gọi `POST /api/auth/logout`:
  1. Đánh dấu `revokedAt = now` cho `refresh_token` trong DB.
  2. Xóa cookie `refresh_token` (`path: '/api/auth'`).
  3. Lưu `blacklist:access:{jti}` vào Redis với TTL bằng thời gian sống còn lại của access token (`exp - now`).
- `JwtStrategy.validate()` kiểm tra `blacklist:access:{jti}` trong Redis; nếu tồn tại thì trả `401 Unauthorized`.

---

## 3. Phân quyền Role + CASL Ownership

- **`RolesGuard` + `@Roles(...)`:** Kiểm tra vai trò (`CANDIDATE`, `RECRUITER`, `ADMIN`) ở tầng route/controller.
- **`PoliciesGuard` + `@CheckPolicies(...)` + `CaslAbilityFactory`:** Bổ sung kiểm tra quyền trên từng thực thể (`@casl/prisma`):
  - `ADMIN`: `manage all`.
  - `CANDIDATE`: quản lý `CandidateProfile`, `CvFile`, `CandidateSkill`, `CandidateExperience`, `CandidateEducation`, `CandidateCertificate` của chính mình (`candidateId === user.id`); tạo/đọc/cập nhật `Application` của mình.
  - `RECRUITER`: đọc/cập nhật `Company` mình thuộc (`recruiters.some.userId === user.id`), quản lý `Job` và đọc/cập nhật `Application` thuộc công ty mình.

---

## 4. Rate Limiting (Redis)

- `RateLimitGuard` (`APP_GUARD` global) đếm request qua Redis bằng lệnh `INCR` + `EXPIRE` với key `rate-limit:{ip}:{method}:{route}`.
- Giới hạn mặc định đọc từ `THROTTLE_LIMIT` (`100`) và `THROTTLE_TTL` (`60` giây). Vượt ngưỡng trả `429 Too Many Requests`. Có thể override per-route bằng `@RateLimit(limit, ttl)`.

---

## 5. Làm cứng HTTP & Validation

- **Helmet:** `app.use(helmet())` thiết lập các security headers (`X-Content-Type-Options`, `X-Frame-Options`, ...).
- **CORS:** Bật `credentials: true`, origin đọc từ `CORS_ORIGIN`.
- **ValidationPipe:** `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` — tự động loại bỏ và báo lỗi `400` nếu body chứa field không khai báo trong DTO.
- **LoggerMiddleware:** Ghi log `method`, `originalUrl`, `statusCode` và thời gian xử lý (`ms`) cho mọi request.

---

## 6. Google OAuth2 & Email SMTP

- **Google OAuth2 (`GoogleStrategy`):**
  1. `GET /api/auth/google` chuyển hướng sang trang đăng nhập Google (`scope: ['email', 'profile']`).
  2. `GET /api/auth/google/callback` tìm user theo `googleId` hoặc `email` (nếu chưa có sẽ tự tạo user `CANDIDATE`, `emailVerified: true`).
  3. Sinh `accessToken` + `refreshToken`, set cookie `refresh_token` và redirect về `${FRONTEND_URL}/auth/callback?accessToken=...`.
- **SMTP (`MailService` - Nodemailer):** Gửi email thật cho `sendVerifyEmail` (xác thực tài khoản) và `sendResetPasswordEmail` (đặt lại mật khẩu, token hết hạn sau 15 phút). Nếu lỗi SMTP, hệ thống log warning và không làm gián đoạn luồng đăng ký.

---

[Quay lại Mục lục](./README.md)
