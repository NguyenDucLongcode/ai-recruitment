import { subject } from '@casl/ability';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream, existsSync, promises as fsPromises } from 'fs';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { AiTargetType } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import { CreateCertificateDto } from '../dto/create-certificate.dto';
import { CreateEducationDto } from '../dto/create-education.dto';
import { CreateExperienceDto } from '../dto/create-experience.dto';
import { CreateProjectDto } from '../dto/create-project.dto';
import { CreateSkillDto } from '../dto/create-skill.dto';
import { UpdateCertificateDto } from '../dto/update-certificate.dto';
import { UpdateEducationDto } from '../dto/update-education.dto';
import { UpdateExperienceDto } from '../dto/update-experience.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import { UpdateProjectDto } from '../dto/update-project.dto';
import { UpdateSkillDto } from '../dto/update-skill.dto';

type OwnedSubjectName =
  | 'CvFile'
  | 'CandidateSkill'
  | 'CandidateExperience'
  | 'CandidateEducation'
  | 'CandidateCertificate'
  | 'CandidateProject';

/**
 * Chuẩn hóa tên file UTF-8 để khắc phục lỗi mojibake do Multer/busboy mặc định decode originalname theo latin1.
 */
function normalizeUtf8Filename(originalname: string): string {
  // Nếu chuỗi đã chứa ký tự Unicode ngoài bảng Latin-1 (> 0xFF) thì đã là UTF-8 chuẩn
  if (/[^\u0000-\u00ff]/.test(originalname)) {
    return originalname;
  }
  const decoded = Buffer.from(originalname, 'latin1').toString('utf8');
  // Chỉ dùng kết quả decode khi không chứa ký tự lỗi thay thế (U+FFFD) và khác chuỗi gốc
  if (!decoded.includes('\uFFFD') && decoded !== originalname) {
    return decoded;
  }
  return originalname;
}

/** Chuyển chuỗi YYYY-MM (hoặc YYYY-MM-DD) sang Date UTC hợp lệ. */
function parseFlexibleDate(value: string): Date {
  if (/^\d{4}-\d{2}$/.test(value)) {
    return new Date(`${value}-01T00:00:00.000Z`);
  }
  return new Date(value);
}

/**
 * Service quản lý hồ sơ, kỹ năng, kinh nghiệm, học vấn, chứng chỉ, dự án, CV và lịch sử AI của ứng viên.
 */
@Injectable()
export class CandidateService {
  private readonly logger = new Logger(CandidateService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
    private readonly redisService: RedisService,
  ) {}

  /** Kiểm tra quyền sở hữu tài nguyên bằng CASL; ném 403 nếu bản ghi không thuộc ứng viên hiện tại. */
  private assertOwnership<T extends Record<string, unknown>>(
    user: CurrentUserPayload,
    action: Action,
    subjectName: OwnedSubjectName,
    record: T,
  ): void {
    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });

    if (!ability.can(action, subject(subjectName, record as never))) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập tài nguyên này',
      );
    }
  }

  /** Xóa toàn bộ cache gợi ý việc làm AI của candidate khi danh sách CV thay đổi. */
  private async invalidateSuggestCache(userId: string): Promise<void> {
    try {
      const keys = await this.redisService.keys(`ai:suggest:${userId}:*`);
      if (keys.length > 0) {
        await this.redisService.del(...keys);
      }
    } catch (err) {
      this.logger.warn(
        `Không thể xóa cache suggest cho user ${userId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  // ==================== Profile ====================

  /** Lấy hồ sơ CandidateProfile của ứng viên hiện tại (trả null nếu chưa tạo). */
  async getProfile(userId: string) {
    return this.prisma.candidateProfile.findUnique({
      where: { userId },
    });
  }

  /** Tạo mới hoặc cập nhật CandidateProfile theo userId. */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.candidateProfile.upsert({
      where: { userId },
      create: {
        userId,
        ...dto,
      },
      update: {
        ...dto,
      },
    });
  }

  // ==================== Skills ====================

  async getSkills(userId: string) {
    return this.prisma.candidateSkill.findMany({
      where: { candidateId: userId },
      orderBy: { id: 'desc' },
    });
  }

  async createSkill(userId: string, dto: CreateSkillDto) {
    return this.prisma.candidateSkill.create({
      data: {
        candidateId: userId,
        name: dto.name,
        level: dto.level,
      },
    });
  }

  /** Cập nhật kỹ năng; kiểm tra ownership qua CASL trước khi sửa. */
  async updateSkill(user: CurrentUserPayload, id: string, dto: UpdateSkillDto) {
    const skill = await this.prisma.candidateSkill.findUnique({
      where: { id },
    });
    if (!skill) {
      throw new NotFoundException('Không tìm thấy kỹ năng');
    }

    this.assertOwnership(user, Action.Update, 'CandidateSkill', skill);

    return this.prisma.candidateSkill.update({
      where: { id },
      data: {
        name: dto.name,
        level: dto.level,
      },
    });
  }

  /** Xóa kỹ năng; kiểm tra ownership qua CASL trước khi xóa. */
  async deleteSkill(user: CurrentUserPayload, id: string) {
    const skill = await this.prisma.candidateSkill.findUnique({
      where: { id },
    });
    if (!skill) {
      throw new NotFoundException('Không tìm thấy kỹ năng');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateSkill', skill);

    await this.prisma.candidateSkill.delete({ where: { id } });
    return { message: 'Đã xóa kỹ năng thành công' };
  }

  // ==================== Experiences ====================

  async getExperiences(userId: string) {
    return this.prisma.candidateExperience.findMany({
      where: { candidateId: userId },
      orderBy: { startDate: 'desc' },
    });
  }

  async createExperience(userId: string, dto: CreateExperienceDto) {
    return this.prisma.candidateExperience.create({
      data: {
        candidateId: userId,
        companyName: dto.companyName,
        position: dto.position,
        startDate: parseFlexibleDate(dto.startDate),
        endDate: dto.endDate ? parseFlexibleDate(dto.endDate) : undefined,
        description: dto.description,
      },
    });
  }

  async updateExperience(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateExperienceDto,
  ) {
    const experience = await this.prisma.candidateExperience.findUnique({
      where: { id },
    });
    if (!experience) {
      throw new NotFoundException('Không tìm thấy kinh nghiệm làm việc');
    }

    this.assertOwnership(user, Action.Update, 'CandidateExperience', experience);

    const nextStart = dto.startDate
      ? parseFlexibleDate(dto.startDate)
      : experience.startDate;
    const nextEnd = dto.endDate
      ? parseFlexibleDate(dto.endDate)
      : experience.endDate;

    // Kiểm tra lại ràng buộc ngày khi chỉ cập nhật 1 trong 2 trường startDate/endDate
    if (nextEnd && nextEnd <= nextStart) {
      throw new BadRequestException('Tháng kết thúc phải sau tháng bắt đầu');
    }

    return this.prisma.candidateExperience.update({
      where: { id },
      data: {
        companyName: dto.companyName,
        position: dto.position,
        startDate: dto.startDate ? parseFlexibleDate(dto.startDate) : undefined,
        endDate: dto.endDate ? parseFlexibleDate(dto.endDate) : undefined,
        description: dto.description,
      },
    });
  }

  async deleteExperience(user: CurrentUserPayload, id: string) {
    const experience = await this.prisma.candidateExperience.findUnique({
      where: { id },
    });
    if (!experience) {
      throw new NotFoundException('Không tìm thấy kinh nghiệm làm việc');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateExperience', experience);

    await this.prisma.candidateExperience.delete({ where: { id } });
    return { message: 'Đã xóa kinh nghiệm thành công' };
  }

  // ==================== Educations ====================

  async getEducations(userId: string) {
    return this.prisma.candidateEducation.findMany({
      where: { candidateId: userId },
      orderBy: { startDate: 'desc' },
    });
  }

  async createEducation(userId: string, dto: CreateEducationDto) {
    return this.prisma.candidateEducation.create({
      data: {
        candidateId: userId,
        school: dto.school,
        degree: dto.degree,
        major: dto.major,
        startDate: parseFlexibleDate(dto.startDate),
        endDate: dto.endDate ? parseFlexibleDate(dto.endDate) : undefined,
      },
    });
  }

  async updateEducation(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateEducationDto,
  ) {
    const education = await this.prisma.candidateEducation.findUnique({
      where: { id },
    });
    if (!education) {
      throw new NotFoundException('Không tìm thấy thông tin học vấn');
    }

    this.assertOwnership(user, Action.Update, 'CandidateEducation', education);

    const nextStart = dto.startDate
      ? parseFlexibleDate(dto.startDate)
      : education.startDate;
    const nextEnd = dto.endDate
      ? parseFlexibleDate(dto.endDate)
      : education.endDate;

    if (nextEnd && nextEnd <= nextStart) {
      throw new BadRequestException('Tháng kết thúc phải sau tháng bắt đầu');
    }

    return this.prisma.candidateEducation.update({
      where: { id },
      data: {
        school: dto.school,
        degree: dto.degree,
        major: dto.major,
        startDate: dto.startDate ? parseFlexibleDate(dto.startDate) : undefined,
        endDate: dto.endDate ? parseFlexibleDate(dto.endDate) : undefined,
      },
    });
  }

  async deleteEducation(user: CurrentUserPayload, id: string) {
    const education = await this.prisma.candidateEducation.findUnique({
      where: { id },
    });
    if (!education) {
      throw new NotFoundException('Không tìm thấy thông tin học vấn');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateEducation', education);

    await this.prisma.candidateEducation.delete({ where: { id } });
    return { message: 'Đã xóa thông tin học vấn thành công' };
  }

  // ==================== Certificates ====================

  async getCertificates(userId: string) {
    return this.prisma.candidateCertificate.findMany({
      where: { candidateId: userId },
      orderBy: { id: 'desc' },
    });
  }

  async createCertificate(userId: string, dto: CreateCertificateDto) {
    return this.prisma.candidateCertificate.create({
      data: {
        candidateId: userId,
        name: dto.name,
        issuer: dto.issuer,
        issuedAt: dto.issuedAt ? parseFlexibleDate(dto.issuedAt) : undefined,
      },
    });
  }

  async updateCertificate(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateCertificateDto,
  ) {
    const certificate = await this.prisma.candidateCertificate.findUnique({
      where: { id },
    });
    if (!certificate) {
      throw new NotFoundException('Không tìm thấy chứng chỉ');
    }

    this.assertOwnership(
      user,
      Action.Update,
      'CandidateCertificate',
      certificate,
    );

    return this.prisma.candidateCertificate.update({
      where: { id },
      data: {
        name: dto.name,
        issuer: dto.issuer,
        issuedAt: dto.issuedAt ? parseFlexibleDate(dto.issuedAt) : undefined,
      },
    });
  }

  async deleteCertificate(user: CurrentUserPayload, id: string) {
    const certificate = await this.prisma.candidateCertificate.findUnique({
      where: { id },
    });
    if (!certificate) {
      throw new NotFoundException('Không tìm thấy chứng chỉ');
    }

    this.assertOwnership(
      user,
      Action.Delete,
      'CandidateCertificate',
      certificate,
    );

    await this.prisma.candidateCertificate.delete({ where: { id } });
    return { message: 'Đã xóa chứng chỉ thành công' };
  }

  // ==================== Projects ====================

  /** Lấy danh sách dự án cá nhân của ứng viên hiện tại. */
  async getProjects(userId: string) {
    return this.prisma.candidateProject.findMany({
      where: { candidateId: userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Thêm mới dự án cá nhân cho ứng viên hiện tại. */
  async createProject(userId: string, dto: CreateProjectDto) {
    return this.prisma.candidateProject.create({
      data: {
        candidateId: userId,
        name: dto.name,
        role: dto.role,
        description: dto.description,
        technologies: dto.technologies,
        link: dto.link,
        startDate: dto.startDate,
        endDate: dto.endDate,
      },
    });
  }

  /** Cập nhật dự án cá nhân; kiểm tra ownership qua CASL và tính hợp lệ ngày tháng. */
  async updateProject(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateProjectDto,
  ) {
    const project = await this.prisma.candidateProject.findUnique({
      where: { id },
    });
    if (!project) {
      throw new NotFoundException('Không tìm thấy dự án');
    }

    this.assertOwnership(user, Action.Update, 'CandidateProject', project);

    const nextStart = dto.startDate ?? project.startDate;
    const nextEnd = dto.endDate ?? project.endDate;
    if (nextStart && nextEnd && nextEnd <= nextStart) {
      throw new BadRequestException('Tháng kết thúc phải sau tháng bắt đầu');
    }

    return this.prisma.candidateProject.update({
      where: { id },
      data: {
        name: dto.name,
        role: dto.role,
        description: dto.description,
        technologies: dto.technologies,
        link: dto.link,
        startDate: dto.startDate,
        endDate: dto.endDate,
      },
    });
  }

  /** Xóa dự án cá nhân; kiểm tra ownership qua CASL. */
  async deleteProject(user: CurrentUserPayload, id: string) {
    const project = await this.prisma.candidateProject.findUnique({
      where: { id },
    });
    if (!project) {
      throw new NotFoundException('Không tìm thấy dự án');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateProject', project);

    await this.prisma.candidateProject.delete({ where: { id } });
    return { message: 'Đã xóa dự án thành công' };
  }

  // ==================== CV Files ====================

  /** Lưu thông tin file CV đã upload lên đĩa (chuẩn hóa tên UTF-8); tự động đặt mặc định nếu đây là CV đầu tiên. */
  async uploadCv(userId: string, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file CV');
    }

    const normalizedFileName = normalizeUtf8Filename(file.originalname);

    const created = await this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.cvFile.count({
        where: { candidateId: userId },
      });

      return tx.cvFile.create({
        data: {
          candidateId: userId,
          fileName: normalizedFileName,
          filePath: file.path,
          isDefault: existingCount === 0,
        },
      });
    });

    await this.invalidateSuggestCache(userId);
    return created;
  }

  async getCvs(userId: string) {
    return this.prisma.cvFile.findMany({
      where: { candidateId: userId },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  /** Đặt CV chỉ định làm mặc định và bỏ cờ mặc định của các CV khác trong cùng transaction. */
  async setDefaultCv(user: CurrentUserPayload, id: string) {
    const cv = await this.prisma.cvFile.findUnique({ where: { id } });
    if (!cv) {
      throw new NotFoundException('Không tìm thấy file CV');
    }

    this.assertOwnership(user, Action.Update, 'CvFile', cv);

    return this.prisma.$transaction(async (tx) => {
      await tx.cvFile.updateMany({
        where: { candidateId: cv.candidateId },
        data: { isDefault: false },
      });

      return tx.cvFile.update({
        where: { id },
        data: { isDefault: true },
      });
    });
  }

  /** Xóa bản ghi CV và file vật lý; nếu xóa CV mặc định thì chuyển mặc định sang CV mới nhất còn lại. */
  async deleteCv(user: CurrentUserPayload, id: string) {
    const cv = await this.prisma.cvFile.findUnique({ where: { id } });
    if (!cv) {
      throw new NotFoundException('Không tìm thấy file CV');
    }

    this.assertOwnership(user, Action.Delete, 'CvFile', cv);

    await this.prisma.$transaction(async (tx) => {
      await tx.cvFile.delete({ where: { id } });

      if (cv.isDefault) {
        const latestRemaining = await tx.cvFile.findFirst({
          where: { candidateId: cv.candidateId },
          orderBy: { uploadedAt: 'desc' },
        });
        if (latestRemaining) {
          await tx.cvFile.update({
            where: { id: latestRemaining.id },
            data: { isDefault: true },
          });
        }
      }
    });

    try {
      await fsPromises.unlink(cv.filePath);
    } catch {
      // Bỏ qua nếu file vật lý không còn trên đĩa
    }

    await this.invalidateSuggestCache(cv.candidateId);

    return { message: 'Đã xóa CV thành công' };
  }

  /** Kiểm tra quyền CASL (chủ sở hữu hoặc ADMIN) và mở luồng đọc file CV để tải về. */
  async downloadCv(user: CurrentUserPayload, id: string) {
    const cv = await this.prisma.cvFile.findUnique({ where: { id } });
    if (!cv) {
      throw new NotFoundException('Không tìm thấy file CV');
    }

    this.assertOwnership(user, Action.Read, 'CvFile', cv);

    if (!existsSync(cv.filePath)) {
      throw new NotFoundException('Không tìm thấy file CV trên hệ thống');
    }

    return {
      cv,
      stream: createReadStream(cv.filePath),
    };
  }

  // ==================== AI History ====================

  /** Lấy lịch sử phân tích AI của các CV thuộc ứng viên hiện tại, sắp xếp mới nhất trước. */
  async getAiHistory(userId: string) {
    return this.prisma.aiAnalysisHistory.findMany({
      where: {
        targetType: AiTargetType.CV,
        createdBy: userId,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
