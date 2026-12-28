# Module AI

## 1. Cấu hình Ollama Client

- Chỉ sử dụng nhà cung cấp `ollama` (`AI_PROVIDER=ollama`, kiểm tra khi khởi động `OllamaAiClient`).
- Cấu hình qua biến môi trường:
  - `OLLAMA_BASE_URL`: mặc định `http://localhost:11434` (trong Docker dùng `http://host.docker.internal:11434`).
  - `OLLAMA_MODEL`: mặc định `qwen3:4b` (khuyến nghị `qwen3:4b-instruct` để phản hồi nhanh).
- Giao tiếp qua `POST ${OLLAMA_BASE_URL}/api/chat` với `stream: false`, `format: 'json'` và timeout **120 giây** (`AbortController`).
- Nếu Ollama không phản hồi hoặc trả JSON không hợp lệ (sau khi strip markdown code fence), hệ thống ném `502 Bad Gateway` và **không** lưu vào lịch sử AI.

---

## 2. Danh sách Endpoint AI (`/api/ai`)

| Method | Path | Role | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/cv/:cvId/analyze` | `CANDIDATE` | Trích xuất text CV (`.pdf`/`.docx`) và phân tích `skills`, `experiences`, `educations`, `certificates`, `missingInfo` |
| `POST` | `/api/ai/cv/:cvId/evaluate` | `CANDIDATE` | Đánh giá chất lượng CV (`score`, `strengths`, `improvements`, `suggestions`) |
| `GET` | `/api/ai/jobs/suggest` | `CANDIDATE` | Đối chiếu kỹ năng & kinh nghiệm với top 20 job `APPROVED` còn hạn, trả `suggestions` theo `similarity` giảm dần |
| `POST` | `/api/ai/job/:jobId/parse` | `RECRUITER` | Phân tích JD thành `position`, `requiredSkills`, `preferredSkills`, `experienceRequired`, `educationRequired` |
| `POST` | `/api/ai/match` | `RECRUITER` | Đánh giá mức độ phù hợp giữa CV và JD (`overallScore`, `criteria`, `missingCriteria`, `explanation`) |
| `GET` | `/api/ai/match/ranking` | `RECRUITER` | Xếp hạng các ứng viên (trừ `WITHDRAWN`) của một job theo `score` hoặc `date`, hỗ trợ lọc theo `skill` |

---

## 3. Nguyên tắc kiểm soát AI

Mọi `systemPrompt` đều bắt buộc tuân thủ:
1. Không sử dụng giới tính, tuổi, dân tộc, tôn giáo làm tiêu chí đánh giá.
2. Không tự tạo kinh nghiệm hoặc kỹ năng không có trong CV/hồ sơ.
3. Luôn trả giải thích rõ ràng (`explanation` / `reason`).
4. Phân biệt thông tin có sẵn trong CV và thông tin suy luận cần kiểm tra lại (`needManualCheck`).
5. Kết quả AI chỉ mang tính tham khảo; **tuyệt đối không tự động thay đổi `Application.status`**.

---

## 4. Lưu lịch sử & Cache Redis

- **Lưu lịch sử (`AiAnalysisHistory`):** Mọi kết quả phân tích hợp lệ được lưu vào bảng `ai_analysis_histories` (`targetType`: `CV`, `JOB`, hoặc `MATCH`; `targetId` là UUID tương ứng; `resultJson`; `createdBy`).
- **Cache Ranking trong Redis:** `GET /api/ai/match/ranking` cache kết quả matching theo key `ai:ranking:{jobId}:{cvId}` với TTL **3600 giây (1 giờ)** để tránh gọi lại LLM cho cùng cặp CV–Job. Nếu Redis gặp sự cố, hệ thống tự bỏ qua cache và vẫn trả kết quả bình thường.

---

[Quay lại Mục lục](./README.md)
