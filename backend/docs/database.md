# Cơ sở dữ liệu (PostgreSQL + Prisma 7)

## 1. Danh sách Model chính

| Model | Bảng DB | Mô tả |
| :--- | :--- | :--- |
| `User` | `users` | Tài khoản người dùng (`CANDIDATE`, `RECRUITER`, `ADMIN`), hỗ trợ Google OAuth (`googleId`) và khóa tài khoản |
| `CandidateProfile` | `candidate_profiles` | Thông tin hồ sơ cá nhân ứng viên (1-1 với `User`) |
| `CvFile` | `cv_files` | File CV đã upload (`.pdf`, `.docx`), cờ `isDefault` |
| `CandidateSkill` | `candidate_skills` | Kỹ năng của ứng viên |
| `CandidateExperience` | `candidate_experiences` | Kinh nghiệm làm việc của ứng viên |
| `CandidateEducation` | `candidate_educations` | Học vấn của ứng viên |
| `CandidateCertificate` | `candidate_certificates` | Chứng chỉ của ứng viên |
| `Company` | `companies` | Hồ sơ doanh nghiệp, trạng thái xác thực (`PENDING`/`VERIFIED`/`REJECTED`) và cờ `isLocked` |
| `Recruiter` | `recruiters` | Liên kết tài khoản `RECRUITER` với `Company` |
| `Job` | `jobs` | Tin tuyển dụng, mức lương, hạn nộp, trạng thái kiểm duyệt |
| `JobSkill` | `job_skills` | Kỹ năng yêu cầu/ưu tiên gắn với `Job` |
| `Application` | `applications` | Đơn ứng tuyển gắn `Job`, `Candidate`, và snapshot `CvFile` |
| `ApplicationStatusHistory` | `application_status_histories` | Lịch sử thay đổi trạng thái đơn ứng tuyển |
| `InternalNote` | `internal_notes` | Ghi chú nội bộ của Recruiter trên đơn ứng tuyển |
| `Interview` | `interviews` | Lịch phỏng vấn gắn với `Application` |
| `AiAnalysisHistory` | `ai_analysis_histories` | Lưu kết quả JSON từ các lần gọi AI (`CV`, `JOB`, `MATCH`) |
| `Notification` | `notifications` | Thông báo gửi cho người dùng |
| `RefreshToken` | `refresh_tokens` | Lưu refresh token phục vụ rotation và thu hồi |

---

## 2. Quan hệ chính

- **1-1:** `User` ↔ `CandidateProfile`; `User` ↔ `Recruiter`.
- **1-n:**
  - `User` → `CvFile`, `CandidateSkill`, `CandidateExperience`, `CandidateEducation`, `CandidateCertificate`, `Notification`, `RefreshToken`, `AiAnalysisHistory`.
  - `Company` → `Recruiter`, `Job`.
  - `Job` → `JobSkill`, `Application`.
  - `Application` → `ApplicationStatusHistory`, `InternalNote`, `Interview`.
  - `CvFile` → `Application`.

---

## 3. Danh sách Enum

- `Role`: `CANDIDATE`, `RECRUITER`, `ADMIN`
- `UserStatus`: `ACTIVE`, `LOCKED`
- `CompanyVerificationStatus`: `PENDING`, `VERIFIED`, `REJECTED`
- `JobStatus`: `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `ARCHIVED`, `EXPIRED`
- `ApplicationStatus`: `SUBMITTED`, `REVIEWING`, `SHORTLISTED`, `INTERVIEW`, `OFFERED`, `HIRED`, `REJECTED`, `WITHDRAWN`
- `AiTargetType`: `CV`, `JOB`, `MATCH`

---

## 4. Quy tắc thiết kế

- **UUID Primary Key:** Toàn bộ 18 model sử dụng `id String @id @default(uuid())`.
- **Chống ứng tuyển trùng:** `Application` có `@@unique([jobId, candidateId])`.
- **Index quan trọng:**
  - `Job`: `@@index([status])`, `@@index([deadline])`, `@@index([companyId])`.
  - `Application`: `@@index([status])`, `@@index([jobId])`, `@@index([candidateId])`.
  - `ApplicationStatusHistory`: `@@index([applicationId])`.
  - `AiAnalysisHistory`: `@@index([targetType, targetId])`.
  - `Notification`: `@@index([userId, isRead])`.
  - `RefreshToken`: `@@index([userId])`.

---

## 5. Migration & Seed

```bash
# Kiểm tra trạng thái migration
npx prisma migrate status

# Tạo và áp dụng migration mới (development)
npx prisma migrate dev --name <ten_migration>

# Áp dụng migration trên production / container
npx prisma migrate deploy

# Reset toàn bộ DB (CHỈ dùng ở môi trường dev)
npx prisma migrate reset --force

# Sinh lại Prisma Client sau khi sửa schema
npx prisma generate

# Chạy seed dữ liệu mẫu (idempotent - chạy lại nhiều lần không lỗi)
npx prisma db seed
# hoặc
npm run db:seed
```

---

[Quay lại Mục lục](./README.md)
