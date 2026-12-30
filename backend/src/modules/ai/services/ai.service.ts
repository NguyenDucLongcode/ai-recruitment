import { subject } from '@casl/ability';
import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { existsSync, promises as fsPromises } from 'fs';
import * as mammoth from 'mammoth';
import { extname } from 'path';
import { PDFParse } from 'pdf-parse';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { Prisma } from '../../../generated/prisma/client';
import {
  AiTargetType,
  ApplicationStatus,
  JobStatus,
  Role,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import { AI_CLIENT, type AiClient } from '../clients/ai-client.interface';
import { AnalyzeCvDto } from '../dto/analyze-cv.dto';
import { MatchCvJobDto } from '../dto/match-cv-job.dto';
import { RankingQueryDto } from '../dto/ranking-query.dto';

// Bộ quy tắc kiểm soát AI bắt buộc đưa vào mọi systemPrompt: cố định trả bằng tiếng Việt theo yêu cầu đồ án
const COMMON_AI_CONTROL_RULES =
  'Luôn trả lời bằng tiếng Việt. ' +
  'Không sử dụng giới tính, tuổi, dân tộc, tôn giáo làm tiêu chí. ' +
  'Không tự tạo kinh nghiệm hoặc kỹ năng không có trong CV/hồ sơ. ' +
  'Luôn trả giải thích rõ ràng (explanation/reason). ' +
  'Kết quả chỉ mang tính tham khảo, không phải quyết định tuyển dụng. ' +
  'Phân biệt rõ thông tin có trong CV và thông tin suy luận (ghi vào needManualCheck nếu cần kiểm tra thủ công). ' +
  'Chỉ trả JSON hợp lệ, không thêm text ngoài JSON.';

/**
 * Service xử lý các tác vụ AI (phân tích/đánh giá CV, gợi ý việc, phân tích JD, matching và xếp hạng).
 * Mọi kết quả chỉ mang tính tham khảo, lưu vào AiAnalysisHistory và không tự động đổi Application.status.
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly rankingCacheTtlSeconds = 3600;
  private readonly suggestCacheTtlSeconds = 3600;

  constructor(
    @Inject(AI_CLIENT) private readonly aiClient: AiClient,
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
    private readonly redisService: RedisService,
  ) {}

  /** Loại bỏ markdown code fence (nếu có) và parse JSON; ném 502 nếu AI trả về chuỗi không hợp lệ. */
  private parseAiJson<T = Record<string, unknown>>(raw: string): T {
    let cleaned = raw.trim();
    const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (fenceMatch && fenceMatch[1]) {
      cleaned = fenceMatch[1].trim();
    }

    try {
      return JSON.parse(cleaned) as T;
    } catch {
      throw new BadGatewayException('AI trả về định dạng JSON không hợp lệ');
    }
  }

  /** Trích xuất plain text từ file .pdf (pdf-parse) hoặc .docx (mammoth); ném 400 nếu file rỗng/lỗi. */
  async extractTextFromFile(filePath: string): Promise<string> {
    if (!filePath || !existsSync(filePath)) {
      throw new BadRequestException('Không thể trích xuất nội dung từ file');
    }

    const ext = extname(filePath).toLowerCase();
    try {
      let text = '';
      if (ext === '.pdf') {
        const buffer = await fsPromises.readFile(filePath);
        const parser = new PDFParse({ data: buffer });
        try {
          const result = await parser.getText();
          text = result.text ?? '';
        } finally {
          await parser.destroy().catch(() => undefined);
        }
      } else if (ext === '.docx') {
        const result = await mammoth.extractRawText({ path: filePath });
        text = result.value ?? '';
      } else {
        throw new BadRequestException('Không thể trích xuất nội dung từ file');
      }

      const trimmed = text.trim();
      if (!trimmed) {
        throw new BadRequestException('Không thể trích xuất nội dung từ file');
      }
      return trimmed;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Không thể trích xuất nội dung từ file');
    }
  }

  /**
   * Kiểm tra quyền truy cập CV:
   * - CANDIDATE / ADMIN: kiểm tra qua CASL (chủ sở hữu CV hoặc Admin).
   * - RECRUITER: chỉ cho phép khi CV đó được nộp vào ít nhất 1 job thuộc công ty của recruiter.
   */
  private async assertCvAccess(user: CurrentUserPayload, cvId: string) {
    const cv = await this.prisma.cvFile.findUnique({ where: { id: cvId } });
    if (!cv) {
      throw new NotFoundException('Không tìm thấy file CV');
    }

    if (user.role === Role.RECRUITER) {
      const hasApplication = await this.prisma.application.findFirst({
        where: {
          cvId,
          job: {
            company: {
              recruiters: {
                some: { userId: user.userId },
              },
            },
          },
        },
        select: { id: true },
      });

      if (!hasApplication) {
        throw new ForbiddenException('Bạn không có quyền truy cập CV này');
      }
      return cv;
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });
    if (!ability.can(Action.Read, subject('CvFile', cv as never))) {
      throw new ForbiddenException('Bạn không có quyền truy cập CV này');
    }

    return cv;
  }

  /**
   * Lấy kết quả phân tích & đánh giá AI mới nhất đã lưu trong AiAnalysisHistory theo cvId
   * (tái sử dụng cache từ Candidate hoặc lần phân tích trước của Recruiter).
   */
  async getCvAnalysisCache(user: CurrentUserPayload, cvId: string) {
    await this.assertCvAccess(user, cvId);

    const history = await this.prisma.aiAnalysisHistory.findMany({
      where: {
        targetType: AiTargetType.CV,
        targetId: cvId,
      },
      orderBy: { createdAt: 'desc' },
    });

    const analyzeItem = history.find((item) => {
      const json = item.resultJson as Record<string, unknown> | null;
      return Boolean(
        json && json.type !== 'evaluate' && Array.isArray(json.skills),
      );
    });

    const evaluateItem = history.find((item) => {
      const json = item.resultJson as Record<string, unknown> | null;
      return Boolean(
        json && (json.type === 'evaluate' || typeof json.score === 'number'),
      );
    });

    return {
      hasAnalyze: Boolean(analyzeItem),
      hasEvaluate: Boolean(evaluateItem),
      analyze: (analyzeItem?.resultJson as Record<string, unknown>) ?? null,
      analyzedAt: analyzeItem?.createdAt ?? null,
      evaluate: (evaluateItem?.resultJson as Record<string, unknown>) ?? null,
      evaluatedAt: evaluateItem?.createdAt ?? null,
    };
  }

  private async assertJobAccess(user: CurrentUserPayload, jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        skills: true,
        company: {
          include: {
            recruiters: {
              select: { userId: true },
            },
          },
        },
      },
    });
    if (!job) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });
    if (!ability.can(Action.Read, subject('Job', job as never))) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập tin tuyển dụng này',
      );
    }

    return job;
  }

  // ==================== Candidate AI ====================

  /**
   * AI-CAN-01: Phân tích cấu trúc CV (summary, skills, experiences, educations, certificates),
   * lưu AiAnalysisHistory và đối chiếu lệch kỹ năng với CandidateSkill (profileMismatch) ở mức cảnh báo.
   */
  async analyzeCv(
    user: CurrentUserPayload,
    cvId: string,
    dto?: AnalyzeCvDto,
  ) {
    const cv = await this.assertCvAccess(user, cvId);
    const cvText = await this.extractTextFromFile(cv.filePath);

    const systemPrompt =
      'Bạn là AI phân tích CV. ' +
      'Phân biệt rõ phần PROFILE/SUMMARY (mục tiêu nghề nghiệp, tóm tắt bản thân) với WORK EXPERIENCE (kinh nghiệm làm việc thực tế tại công ty). ' +
      'Tuyệt đối không đưa đoạn PROFILE/SUMMARY vào mảng experiences; đưa đoạn tóm tắt đó vào trường summary. ' +
      COMMON_AI_CONTROL_RULES;

    const focusNote = dto?.focus ? `\nLưu ý tập trung: ${dto.focus}` : '';
    const userPrompt =
      `Phân tích CV sau và trả JSON với cấu trúc: ` +
      `{ "summary": string, "skills": string[], "experiences": [{ "company": string, "position": string, "startDate": string, "endDate": string, "description": string }], ` +
      `"educations": [{ "school": string, "degree": string, "major": string, "startDate": string, "endDate": string }], ` +
      `"certificates": string[], "missingInfo": string[], "needManualCheck": string[], "explanation": string }.` +
      `${focusNote}\n\nCV:\n${cvText}`;

    const raw = await this.aiClient.chat(userPrompt, systemPrompt);
    const parsed = this.parseAiJson<{
      summary?: string;
      skills?: string[];
      experiences?: unknown[];
      [key: string]: unknown;
    }>(raw);

    await this.prisma.aiAnalysisHistory.create({
      data: {
        targetType: AiTargetType.CV,
        targetId: cvId,
        resultJson: {
          type: 'analyze',
          ...parsed,
        } as Prisma.InputJsonValue,
        createdBy: user.userId,
      },
    });

    // Đối chiếu kỹ năng trích xuất từ CV với CandidateSkill trong hồ sơ (mức 2: chỉ cảnh báo, không tự ghi DB)
    const profileSkills = await this.prisma.candidateSkill.findMany({
      where: { candidateId: cv.candidateId },
      select: { name: true },
    });

    const cvSkillsRaw = Array.isArray(parsed.skills) ? parsed.skills : [];
    const cvSkillMap = new Map<string, string>();
    for (const s of cvSkillsRaw) {
      if (typeof s === 'string' && s.trim()) {
        cvSkillMap.set(s.trim().toLowerCase(), s.trim());
      }
    }

    const profileSkillMap = new Map<string, string>();
    for (const s of profileSkills) {
      if (s.name.trim()) {
        profileSkillMap.set(s.name.trim().toLowerCase(), s.name.trim());
      }
    }

    const missingInProfile: string[] = [];
    for (const [norm, original] of cvSkillMap.entries()) {
      if (!profileSkillMap.has(norm)) {
        missingInProfile.push(original);
      }
    }

    const extraInProfile: string[] = [];
    for (const [norm, original] of profileSkillMap.entries()) {
      if (!cvSkillMap.has(norm)) {
        extraInProfile.push(original);
      }
    }

    return {
      ...parsed,
      profileMismatch: {
        missingInProfile,
        extraInProfile,
      },
    };
  }

  /** AI-CAN-02: Chấm điểm chất lượng CV (0-100) kèm điểm mạnh, điểm cần cải thiện và lưu lịch sử. */
  async evaluateCv(user: CurrentUserPayload, cvId: string) {
    const cv = await this.assertCvAccess(user, cvId);
    const cvText = await this.extractTextFromFile(cv.filePath);

    const systemPrompt = `Bạn là AI đánh giá chất lượng CV. ${COMMON_AI_CONTROL_RULES}`;
    const userPrompt =
      `Đánh giá chất lượng CV sau và trả JSON với cấu trúc: ` +
      `{ "score": number (0-100), "strengths": string[], "improvements": string[], "suggestions": string[], "needManualCheck": string[], "explanation": string }.\n\nCV:\n${cvText}`;

    const raw = await this.aiClient.chat(userPrompt, systemPrompt);
    const parsed = this.parseAiJson<Record<string, unknown>>(raw);

    await this.prisma.aiAnalysisHistory.create({
      data: {
        targetType: AiTargetType.CV,
        targetId: cvId,
        resultJson: {
          type: 'evaluate',
          ...parsed,
        } as Prisma.InputJsonValue,
        createdBy: user.userId,
      },
    });

    return parsed;
  }

  /**
   * AI-CAN-03: Gợi ý việc làm phù hợp cho Candidate:
   * - Nếu truyền cvId: tận dụng AiAnalysisHistory mới nhất của CV đó (hoặc chạy analyzeCv ngầm nếu chưa có).
   * - Nếu không truyền cvId: dùng CandidateSkill + CandidateExperience trong hồ sơ.
   * - Enrich kết quả từ DB (jobTitle, companyName, location, salaryMin, salaryMax, employmentType).
   * - Cache kết quả đã enrich vào Redis TTL 3600s theo key `ai:suggest:${candidateId}:${cvId ?? 'profile'}`.
   */
  async suggestJobs(user: CurrentUserPayload, cvId?: string) {
    const cacheKey = `ai:suggest:${user.userId}:${cvId ?? 'profile'}`;

    // Kiểm tra quyền truy cập CV trước khi đọc cache nếu có cvId
    if (cvId) {
      await this.assertCvAccess(user, cvId);
    }

    try {
      const cached = await this.redisService.getValue(cacheKey);
      if (cached) {
        return JSON.parse(cached) as Record<string, unknown>;
      }
    } catch (err) {
      this.logger.warn(
        `Redis read error for ${cacheKey}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    let candidateSummary: Record<string, unknown>;

    if (cvId) {
      // Tìm lịch sử analyze mới nhất của CV này
      const histories = await this.prisma.aiAnalysisHistory.findMany({
        where: {
          targetType: AiTargetType.CV,
          targetId: cvId,
          createdBy: user.userId,
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      const latestAnalyze = histories.find(
        (h) =>
          typeof h.resultJson === 'object' &&
          h.resultJson !== null &&
          (h.resultJson as Record<string, unknown>).type === 'analyze',
      );

      if (latestAnalyze) {
        const json = latestAnalyze.resultJson as Record<string, unknown>;
        candidateSummary = {
          source: 'cv_analysis',
          skills: json.skills ?? [],
          experiences: json.experiences ?? [],
        };
      } else {
        // Chưa có lịch sử analyze -> tự động chạy analyzeCv ngầm trước
        const analyzed = await this.analyzeCv(user, cvId);
        candidateSummary = {
          source: 'cv_analysis',
          skills: analyzed.skills ?? [],
          experiences: analyzed.experiences ?? [],
        };
      }
    } else {
      const [skills, experiences] = await Promise.all([
        this.prisma.candidateSkill.findMany({
          where: { candidateId: user.userId },
        }),
        this.prisma.candidateExperience.findMany({
          where: { candidateId: user.userId },
        }),
      ]);

      candidateSummary = {
        source: 'candidate_profile',
        skills: skills.map((s) => ({ name: s.name, level: s.level })),
        experiences: experiences.map((e) => ({
          companyName: e.companyName,
          position: e.position,
          description: e.description,
        })),
      };
    }

    const jobs = await this.prisma.job.findMany({
      where: {
        status: JobStatus.APPROVED,
        company: { isLocked: false },
        OR: [{ deadline: null }, { deadline: { gt: new Date() } }],
      },
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        skills: true,
        company: { select: { id: true, name: true } },
      },
    });

    if (jobs.length === 0) {
      return { suggestions: [] };
    }

    const jobMap = new Map(jobs.map((j) => [j.id, j]));

    const jobSummaries = jobs.map((j) => ({
      jobId: j.id,
      title: j.title,
      company: j.company.name,
      location: j.location,
      experienceRequired: j.experienceRequired,
      skills: j.skills.map((s) => s.name),
      description: j.description.slice(0, 500),
    }));

    const systemPrompt = `Bạn là AI gợi ý việc làm phù hợp cho ứng viên. ${COMMON_AI_CONTROL_RULES}`;
    const userPrompt =
      `So sánh hồ sơ ứng viên với danh sách công việc sau và trả JSON với cấu trúc: ` +
      `{ "suggestions": [{ "jobId": string, "similarity": number (0-100), "matchedSkills": string[], "missingSkills": string[], "reason": string }], "needManualCheck": string[], "explanation": string }.\n\n` +
      `Hồ sơ ứng viên:\n${JSON.stringify(candidateSummary)}\n\nDanh sách công việc:\n${JSON.stringify(jobSummaries)}`;

    const raw = await this.aiClient.chat(userPrompt, systemPrompt);
    const parsed = this.parseAiJson<{
      suggestions?: Array<{
        jobId: string;
        similarity: number;
        matchedSkills: string[];
        missingSkills: string[];
        reason?: string;
      }>;
      [key: string]: unknown;
    }>(raw);

    const enrichedSuggestions = (Array.isArray(parsed.suggestions)
      ? [...parsed.suggestions]
      : []
    )
      .filter((item) => jobMap.has(item.jobId))
      .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0))
      .map((item) => {
        const job = jobMap.get(item.jobId)!;
        return {
          ...item,
          jobTitle: job.title,
          companyName: job.company.name,
          location: job.location,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          employmentType: job.employmentType,
        };
      });

    const result = {
      ...parsed,
      suggestions: enrichedSuggestions,
    };

    await this.prisma.aiAnalysisHistory.create({
      data: {
        targetType: AiTargetType.MATCH,
        targetId: cvId ?? user.userId,
        resultJson: {
          type: 'suggest_jobs',
          cvId: cvId ?? null,
          ...result,
        } as Prisma.InputJsonValue,
        createdBy: user.userId,
      },
    });

    try {
      await this.redisService.setValue(
        cacheKey,
        JSON.stringify(result),
        this.suggestCacheTtlSeconds,
      );
    } catch (err) {
      this.logger.warn(
        `Redis write error for ${cacheKey}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    return result;
  }

  // ==================== Recruiter AI ====================

  /** AI-REC-01: Phân tích mô tả công việc (JD) thành danh sách kỹ năng yêu cầu/ưu tiên và lưu lịch sử. */
  async parseJob(user: CurrentUserPayload, jobId: string) {
    const job = await this.assertJobAccess(user, jobId);

    const jdContent = {
      title: job.title,
      location: job.location,
      experienceRequired: job.experienceRequired,
      employmentType: job.employmentType,
      description: job.description,
      skills: job.skills.map((s) => ({
        name: s.name,
        isRequired: s.isRequired,
      })),
    };

    const systemPrompt = `Bạn là AI phân tích mô tả công việc (JD). ${COMMON_AI_CONTROL_RULES}`;
    const userPrompt =
      `Phân tích JD sau và trả JSON với cấu trúc: ` +
      `{ "position": string, "requiredSkills": string[], "preferredSkills": string[], "experienceRequired": number, "educationRequired": string, "otherRequirements": string[], "needManualCheck": string[], "explanation": string }.\n\n` +
      `JD:\n${JSON.stringify(jdContent)}`;

    const raw = await this.aiClient.chat(userPrompt, systemPrompt);
    const parsed = this.parseAiJson<Record<string, unknown>>(raw);

    await this.prisma.aiAnalysisHistory.create({
      data: {
        targetType: AiTargetType.JOB,
        targetId: jobId,
        resultJson: parsed as Prisma.InputJsonValue,
        createdBy: user.userId,
      },
    });

    return parsed;
  }

  private async runMatchInternal(
    job: {
      id: string;
      title: string;
      description: string;
      experienceRequired: number | null;
      skills: Array<{ name: string; isRequired: boolean }>;
    },
    cvText: string,
  ) {
    const jdContent = {
      title: job.title,
      experienceRequired: job.experienceRequired,
      description: job.description,
      skills: job.skills.map((s) => ({
        name: s.name,
        isRequired: s.isRequired,
      })),
    };

    // Chỉ thị bắt buộc tiếng Việt cho riêng 2 API matchCvJob và getMatchRanking
    const systemPrompt =
      'Bạn là AI đánh giá mức độ phù hợp giữa CV và tin tuyển dụng (JD). ' +
      'Trả lời hoàn toàn bằng tiếng Việt, kể cả khi CV hoặc JD viết bằng tiếng Anh. ' +
      'Chỉ giữ nguyên tên riêng, tên công nghệ, framework, tên trường, tên công ty, tên chứng chỉ gốc (NestJS, TypeScript, PostgreSQL, AWS, Cisco CCNA...). ' +
      'Toàn bộ explanation, criteria.reason, missingCriteria, needManualCheck, đoạn nhận xét đánh giá mức độ phù hợp phải viết bằng tiếng Việt tự nhiên, rõ ràng. ' +
      COMMON_AI_CONTROL_RULES;
    const userPrompt =
      `Hãy so sánh CV với JD dưới đây và trả về JSON duy nhất với cấu trúc:\n` +
      `{\n` +
      `  "overallScore": number (0-100),\n` +
      `  "matchedSkills": string[],\n` +
      `  "missingSkills": string[],\n` +
      `  "criteria": [{ "name": string, "score": number, "matched": boolean, "reason": string }],\n` +
      `  "missingCriteria": string[],\n` +
      `  "needManualCheck": string[],\n` +
      `  "explanation": string\n` +
      `}\n\n` +
      `JD:\n${JSON.stringify(jdContent)}\n\nCV:\n${cvText}\n\n` +
      `LƯU Ý BẮT BUỘC VỀ NGÔN NGỮ: Dù JD hay CV viết bằng tiếng Anh, TOÀN BỘ giá trị chuỗi mô tả trong JSON ` +
      `(criteria[].name, criteria[].reason, missingCriteria[], needManualCheck[], explanation) PHẢI VIẾT BẰNG TIẾNG VIỆT TỰ NHIÊN ` +
      `(ví dụ: "Kỹ năng chuyên môn", "Ứng viên đáp ứng tốt Next.js và React nhưng chưa có kinh nghiệm thực tế với..."). ` +
      `Chỉ giữ nguyên tên riêng, tên công nghệ, framework, trường học, công ty, chứng chỉ gốc.`;

    const raw = await this.aiClient.chat(userPrompt, systemPrompt);
    return this.parseAiJson<{
      overallScore: number;
      matchedSkills?: string[];
      missingSkills?: string[];
      criteria?: Array<{
        name: string;
        score: number;
        matched: boolean;
        reason: string;
      }>;
      missingCriteria?: string[];
      needManualCheck?: string[];
      explanation?: string;
    }>(raw);
  }

  /** AI-REC-02: So sánh và chấm điểm mức độ phù hợp giữa CV và JD (lưu AiAnalysisHistory, không đổi status đơn). */
  async matchCvJob(user: CurrentUserPayload, dto: MatchCvJobDto) {
    const job = await this.assertJobAccess(user, dto.jobId);
    const cv = await this.prisma.cvFile.findUnique({ where: { id: dto.cvId } });
    if (!cv) {
      throw new NotFoundException('Không tìm thấy file CV');
    }

    const cvText = await this.extractTextFromFile(cv.filePath);
    const parsed = await this.runMatchInternal(job, cvText);

    const application = await this.prisma.application.findUnique({
      where: {
        jobId_candidateId: {
          jobId: dto.jobId,
          candidateId: cv.candidateId,
        },
      },
    });

    await this.prisma.aiAnalysisHistory.create({
      data: {
        targetType: AiTargetType.MATCH,
        targetId: application ? application.id : dto.jobId,
        resultJson: {
          jobId: dto.jobId,
          cvId: dto.cvId,
          applicationId: application?.id ?? null,
          ...parsed,
        } as Prisma.InputJsonValue,
        createdBy: user.userId,
      },
    });

    return parsed;
  }

  /**
   * AI-REC-03: Xếp hạng ứng viên (trừ WITHDRAWN) của một job theo điểm matching hoặc ngày nộp.
   * Dùng Redis cache theo key `ai:ranking:{jobId}:{cvId}` (TTL 1h) để tránh gọi lại LLM; lỗi Redis sẽ được bỏ qua.
   */
  async getMatchRanking(user: CurrentUserPayload, query: RankingQueryDto) {
    const job = await this.assertJobAccess(user, query.jobId);

    const applications = await this.prisma.application.findMany({
      where: {
        jobId: query.jobId,
        status: { not: ApplicationStatus.WITHDRAWN },
      },
      include: {
        cvFile: true,
        candidate: {
          select: {
            email: true,
            candidateProfile: {
              select: { fullName: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rankedResults: Array<{
      applicationId: string;
      candidateId: string;
      candidateEmail: string;
      candidateName: string | null;
      cvId: string;
      cvFileName: string;
      status: ApplicationStatus;
      appliedAt: Date;
      overallScore: number;
      matchedSkills: string[];
      missingSkills: string[];
      explanation?: string;
      createdAt: Date;
    }> = [];

    for (const app of applications) {
      // Dùng prefix ai:ranking:vi2: để bỏ qua cache cũ và áp dụng prompt tiếng Việt chặt chẽ
      const cacheKey = `ai:ranking:vi2:${query.jobId}:${app.cvId}`;
      let matchResult: {
        overallScore: number;
        matchedSkills?: string[];
        missingSkills?: string[];
      } | null = null;

      try {
        const cached = await this.redisService.getValue(cacheKey);
        if (cached) {
          matchResult = JSON.parse(cached) as typeof matchResult;
        }
      } catch (err) {
        this.logger.warn(
          `Redis read error for ${cacheKey}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      if (!matchResult) {
        try {
          const cvText = await this.extractTextFromFile(app.cvFile.filePath);
          const freshResult = await this.runMatchInternal(job, cvText);
          matchResult = freshResult;

          await this.prisma.aiAnalysisHistory.create({
            data: {
              targetType: AiTargetType.MATCH,
              targetId: app.id,
              resultJson: {
                jobId: query.jobId,
                cvId: app.cvId,
                applicationId: app.id,
                ...freshResult,
              } as Prisma.InputJsonValue,
              createdBy: user.userId,
            },
          });

          try {
            await this.redisService.setValue(
              cacheKey,
              JSON.stringify(freshResult),
              this.rankingCacheTtlSeconds,
            );
          } catch (err) {
            this.logger.warn(
              `Redis write error for ${cacheKey}: ${err instanceof Error ? err.message : String(err)}`,
            );
          }
        } catch (err) {
          // Nếu 1 CV bị lỗi đọc file (vd file seed không tồn tại trên đĩa), không làm sập toàn bộ danh sách ranking
          this.logger.warn(
            `Skip ranking AI for application ${app.id}: ${err instanceof Error ? err.message : String(err)}`,
          );
          matchResult = {
            overallScore: 0,
            matchedSkills: [],
            missingSkills: [],
          };
        }
      }

      rankedResults.push({
        applicationId: app.id,
        candidateId: app.candidateId,
        candidateEmail: app.candidate.email,
        candidateName: app.candidate.candidateProfile?.fullName ?? null,
        cvId: app.cvId,
        cvFileName: app.cvFile.fileName,
        status: app.status,
        appliedAt: app.createdAt,
        overallScore: Number(matchResult.overallScore ?? 0),
        matchedSkills: Array.isArray(matchResult.matchedSkills)
          ? matchResult.matchedSkills
          : [],
        missingSkills: Array.isArray(matchResult.missingSkills)
          ? matchResult.missingSkills
          : [],
        explanation:
          (matchResult as { explanation?: string }).explanation ?? undefined,
        createdAt: app.createdAt,
      });
    }

    let filtered = rankedResults;
    if (query.skill) {
      const skillLower = query.skill.toLowerCase();
      filtered = rankedResults.filter((item) =>
        item.matchedSkills.some((s) => s.toLowerCase().includes(skillLower)),
      );
    }

    if (query.sortBy === 'date') {
      filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } else {
      filtered.sort((a, b) => b.overallScore - a.overallScore);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered
      .slice(start, start + limit)
      .map(({ createdAt: _createdAt, ...rest }) => rest);

    return {
      jobId: job.id,
      jobTitle: job.title,
      companyName: job.company.name,
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
