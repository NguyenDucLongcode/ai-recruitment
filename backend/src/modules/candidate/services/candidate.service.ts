import { subject } from '@casl/ability';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream, existsSync, promises as fsPromises } from 'fs';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { AiTargetType } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { CreateCertificateDto } from '../dto/create-certificate.dto';
import { CreateEducationDto } from '../dto/create-education.dto';
import { CreateExperienceDto } from '../dto/create-experience.dto';
import { CreateSkillDto } from '../dto/create-skill.dto';
import { UpdateCertificateDto } from '../dto/update-certificate.dto';
import { UpdateEducationDto } from '../dto/update-education.dto';
import { UpdateExperienceDto } from '../dto/update-experience.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import { UpdateSkillDto } from '../dto/update-skill.dto';

type OwnedSubjectName =
  | 'CvFile'
  | 'CandidateSkill'
  | 'CandidateExperience'
  | 'CandidateEducation'
  | 'CandidateCertificate';

/**
 * Service quản lý hồ sơ, kỹ năng, kinh nghiệm, học vấn, chứng chỉ, CV và lịch sử AI của ứng viên.
 */
@Injectable()
export class CandidateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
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
        'You do not have permission to access this resource',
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
      throw new NotFoundException('Skill not found');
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
      throw new NotFoundException('Skill not found');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateSkill', skill);

    await this.prisma.candidateSkill.delete({ where: { id } });
    return { message: 'Skill deleted successfully' };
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
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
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
      throw new NotFoundException('Experience not found');
    }

    this.assertOwnership(user, Action.Update, 'CandidateExperience', experience);

    return this.prisma.candidateExperience.update({
      where: { id },
      data: {
        companyName: dto.companyName,
        position: dto.position,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        description: dto.description,
      },
    });
  }

  async deleteExperience(user: CurrentUserPayload, id: string) {
    const experience = await this.prisma.candidateExperience.findUnique({
      where: { id },
    });
    if (!experience) {
      throw new NotFoundException('Experience not found');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateExperience', experience);

    await this.prisma.candidateExperience.delete({ where: { id } });
    return { message: 'Experience deleted successfully' };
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
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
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
      throw new NotFoundException('Education not found');
    }

    this.assertOwnership(user, Action.Update, 'CandidateEducation', education);

    return this.prisma.candidateEducation.update({
      where: { id },
      data: {
        school: dto.school,
        degree: dto.degree,
        major: dto.major,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      },
    });
  }

  async deleteEducation(user: CurrentUserPayload, id: string) {
    const education = await this.prisma.candidateEducation.findUnique({
      where: { id },
    });
    if (!education) {
      throw new NotFoundException('Education not found');
    }

    this.assertOwnership(user, Action.Delete, 'CandidateEducation', education);

    await this.prisma.candidateEducation.delete({ where: { id } });
    return { message: 'Education deleted successfully' };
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
        issuedAt: dto.issuedAt ? new Date(dto.issuedAt) : undefined,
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
      throw new NotFoundException('Certificate not found');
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
        issuedAt: dto.issuedAt ? new Date(dto.issuedAt) : undefined,
      },
    });
  }

  async deleteCertificate(user: CurrentUserPayload, id: string) {
    const certificate = await this.prisma.candidateCertificate.findUnique({
      where: { id },
    });
    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    this.assertOwnership(
      user,
      Action.Delete,
      'CandidateCertificate',
      certificate,
    );

    await this.prisma.candidateCertificate.delete({ where: { id } });
    return { message: 'Certificate deleted successfully' };
  }

  // ==================== CV Files ====================

  /** Lưu thông tin file CV đã upload lên đĩa; tự động đặt mặc định nếu đây là CV đầu tiên. */
  async uploadCv(userId: string, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('CV file is required');
    }

    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.cvFile.count({
        where: { candidateId: userId },
      });

      return tx.cvFile.create({
        data: {
          candidateId: userId,
          fileName: file.originalname,
          filePath: file.path,
          isDefault: existingCount === 0,
        },
      });
    });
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
      throw new NotFoundException('CV file not found');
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
      throw new NotFoundException('CV file not found');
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
      // Ignore if file already missing on disk
    }

    return { message: 'CV deleted successfully' };
  }

  /** Kiểm tra quyền CASL (chủ sở hữu hoặc ADMIN) và mở luồng đọc file CV để tải về. */
  async downloadCv(user: CurrentUserPayload, id: string) {
    const cv = await this.prisma.cvFile.findUnique({ where: { id } });
    if (!cv) {
      throw new NotFoundException('CV file not found');
    }

    this.assertOwnership(user, Action.Read, 'CvFile', cv);

    if (!existsSync(cv.filePath)) {
      throw new NotFoundException('CV file not found on disk');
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
