import { subject } from '@casl/ability';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { Prisma } from '../../../generated/prisma/client';
import { JobStatus } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { CreateJobDto } from '../dto/create-job.dto';
import { JobFilterDto } from '../dto/job-filter.dto';
import { RejectJobDto } from '../dto/reject-job.dto';
import { UpdateJobDto } from '../dto/update-job.dto';

/**
 * Service quản lý tin tuyển dụng (Job), bộ lọc public, luồng duyệt và cron tự động hết hạn.
 */
@Injectable()
export class JobService {
  private readonly logger = new Logger(JobService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
  ) {}

  /** Kiểm tra quyền thao tác trên Job qua CASL; chặn recruiter ngoài công ty truy cập hoặc sửa job. */
  private async assertJobAccess(
    user: CurrentUserPayload,
    jobId: string,
    action: Action,
  ) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        company: {
          include: {
            recruiters: {
              select: { userId: true },
            },
          },
        },
        skills: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });

    if (!ability.can(action, subject('Job', job as never))) {
      throw new ForbiddenException(
        'You do not have permission to access this job',
      );
    }

    return job;
  }

  private async getRecruiterCompanyId(userId: string): Promise<string> {
    const recruiter = await this.prisma.recruiter.findUnique({
      where: { userId },
    });

    if (!recruiter) {
      throw new BadRequestException(
        'Recruiter does not belong to any company',
      );
    }

    return recruiter.companyId;
  }

  // ==================== Public ====================

  /** Tìm kiếm và lọc tin tuyển dụng công khai: chỉ trả job APPROVED, chưa hết hạn và công ty không bị khóa. */
  async findPublicJobs(filter: JobFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;
    const now = new Date();

    const andConditions: Prisma.JobWhereInput[] = [
      {
        OR: [{ deadline: null }, { deadline: { gt: now } }],
      },
    ];

    if (filter.q) {
      andConditions.push({
        OR: [
          { title: { contains: filter.q, mode: 'insensitive' } },
          { description: { contains: filter.q, mode: 'insensitive' } },
          { location: { contains: filter.q, mode: 'insensitive' } },
        ],
      });
    }

    if (filter.location) {
      andConditions.push({
        location: { contains: filter.location, mode: 'insensitive' },
      });
    }

    if (filter.salaryMin !== undefined) {
      andConditions.push({
        salaryMax: { gte: filter.salaryMin },
      });
    }

    if (filter.salaryMax !== undefined) {
      andConditions.push({
        salaryMin: { lte: filter.salaryMax },
      });
    }

    if (filter.experienceRequired !== undefined) {
      andConditions.push({
        experienceRequired: { lte: filter.experienceRequired },
      });
    }

    if (filter.employmentType) {
      andConditions.push({
        employmentType: filter.employmentType,
      });
    }

    if (filter.companyId !== undefined) {
      andConditions.push({
        companyId: filter.companyId,
      });
    }

    const where: Prisma.JobWhereInput = {
      status: JobStatus.APPROVED,
      company: { isLocked: false },
      AND: andConditions,
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          company: {
            select: {
              id: true,
              name: true,
              logoUrl: true,
            },
          },
          skills: true,
        },
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /** Xem chi tiết job công khai; trả 404 nếu chưa APPROVED, quá hạn hoặc công ty bị khóa để không lộ tin nội bộ. */
  async findPublicJobById(id: string) {
    const now = new Date();
    const job = await this.prisma.job.findFirst({
      where: {
        id,
        status: JobStatus.APPROVED,
        company: { isLocked: false },
        OR: [{ deadline: null }, { deadline: { gt: now } }],
      },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            logoUrl: true,
            address: true,
            description: true,
          },
        },
        skills: true,
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    return job;
  }

  // ==================== Recruiter ====================

  /** Kiểm tra hạn nộp hồ sơ không được nằm ở quá khứ hoặc bằng thời điểm hiện tại. */
  private validateFutureDeadline(deadline?: string) {
    if (!deadline) return;
    const parsed = new Date(deadline);
    if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
      throw new BadRequestException(
        'Hạn nộp hồ sơ phải lớn hơn thời điểm hiện tại',
      );
    }
  }

  /** Tạo tin tuyển dụng mới với trạng thái DRAFT và danh sách kỹ năng (JobSkill) đi kèm. */
  async createJob(userId: string, dto: CreateJobDto) {
    this.validateFutureDeadline(dto.deadline);
    const companyId = await this.getRecruiterCompanyId(userId);

    return this.prisma.job.create({
      data: {
        companyId,
        createdBy: userId,
        title: dto.title,
        description: dto.description,
        location: dto.location,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        experienceRequired: dto.experienceRequired,
        employmentType: dto.employmentType,
        deadline: dto.deadline ? new Date(dto.deadline) : undefined,
        status: JobStatus.DRAFT,
        ...(dto.skills && dto.skills.length > 0
          ? {
              skills: {
                create: dto.skills.map((skill) => ({
                  name: skill.name,
                  isRequired: skill.isRequired ?? true,
                })),
              },
            }
          : {}),
      },
      include: {
        skills: true,
      },
    });
  }

  async findMyJobs(userId: string, filter: JobFilterDto) {
    const companyId = await this.getRecruiterCompanyId(userId);
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      companyId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.q
        ? {
            OR: [
              { title: { contains: filter.q, mode: 'insensitive' } },
              { description: { contains: filter.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          skills: true,
        },
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findMyJobById(user: CurrentUserPayload, id: string) {
    return this.assertJobAccess(user, id, Action.Read);
  }

  /**
   * Cập nhật tin tuyển dụng và đồng bộ lại JobSkill trong transaction.
   * Nếu job đang APPROVED, tự động đưa về DRAFT để bắt buộc Admin duyệt lại sau khi sửa nội dung.
   */
  async updateJob(user: CurrentUserPayload, id: string, dto: UpdateJobDto) {
    this.validateFutureDeadline(dto.deadline);
    const job = await this.assertJobAccess(user, id, Action.Update);

    const editableStatuses: JobStatus[] = [
      JobStatus.DRAFT,
      JobStatus.REJECTED,
      JobStatus.APPROVED,
    ];
    if (!editableStatuses.includes(job.status)) {
      throw new BadRequestException(
        'Only DRAFT, REJECTED, or APPROVED jobs can be updated',
      );
    }

    const nextStatus =
      job.status === JobStatus.APPROVED ? JobStatus.DRAFT : job.status;

    return this.prisma.$transaction(async (tx) => {
      if (dto.skills !== undefined) {
        await tx.jobSkill.deleteMany({
          where: { jobId: id },
        });
      }

      return tx.job.update({
        where: { id },
        data: {
          title: dto.title,
          description: dto.description,
          location: dto.location,
          salaryMin: dto.salaryMin,
          salaryMax: dto.salaryMax,
          experienceRequired: dto.experienceRequired,
          employmentType: dto.employmentType,
          deadline: dto.deadline ? new Date(dto.deadline) : undefined,
          status: nextStatus,
          ...(job.status === JobStatus.APPROVED ? { rejectReason: null } : {}),
          ...(dto.skills !== undefined
            ? {
                skills: {
                  create: dto.skills.map((skill) => ({
                    name: skill.name,
                    isRequired: skill.isRequired ?? true,
                  })),
                },
              }
            : {}),
        },
        include: {
          skills: true,
        },
      });
    });
  }

  /** Gửi duyệt tin tuyển dụng (DRAFT -> PENDING); ném 400 nếu không ở trạng thái DRAFT. */
  async submitJob(user: CurrentUserPayload, id: string) {
    const job = await this.assertJobAccess(user, id, Action.Update);

    if (job.status !== JobStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT jobs can be submitted');
    }

    return this.prisma.job.update({
      where: { id },
      data: {
        status: JobStatus.PENDING,
        rejectReason: null,
      },
      include: { skills: true },
    });
  }

  async archiveJob(user: CurrentUserPayload, id: string) {
    await this.assertJobAccess(user, id, Action.Update);

    return this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.ARCHIVED },
      include: { skills: true },
    });
  }

  async deleteJob(user: CurrentUserPayload, id: string) {
    await this.assertJobAccess(user, id, Action.Delete);

    await this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.ARCHIVED },
    });

    return { message: 'Job archived successfully' };
  }

  // ==================== Admin ====================

  async findAllJobsForAdmin(filter: JobFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.companyId !== undefined
        ? { companyId: filter.companyId }
        : {}),
      ...(filter.q
        ? {
            OR: [
              { title: { contains: filter.q, mode: 'insensitive' } },
              { description: { contains: filter.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          company: {
            select: {
              id: true,
              name: true,
              verificationStatus: true,
            },
          },
          skills: true,
        },
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /** Admin duyệt tin PENDING -> APPROVED. */
  async approveJob(id: string) {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.status !== JobStatus.PENDING) {
      throw new BadRequestException('Only PENDING jobs can be approved');
    }

    return this.prisma.job.update({
      where: { id },
      data: {
        status: JobStatus.APPROVED,
        rejectReason: null,
      },
      include: { skills: true },
    });
  }

  /** Admin từ chối tin PENDING -> REJECTED kèm rejectReason. */
  async rejectJob(id: string, dto: RejectJobDto) {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.status !== JobStatus.PENDING) {
      throw new BadRequestException('Only PENDING jobs can be rejected');
    }

    return this.prisma.job.update({
      where: { id },
      data: {
        status: JobStatus.REJECTED,
        rejectReason: dto.reason,
      },
      include: { skills: true },
    });
  }

  // ==================== Cron ====================

  /** Cron job chạy mỗi giờ để chuyển các tin APPROVED đã quá deadline sang trạng thái EXPIRED. */
  @Cron(CronExpression.EVERY_HOUR)
  async expireJobs(): Promise<void> {
    const result = await this.prisma.job.updateMany({
      where: {
        status: JobStatus.APPROVED,
        deadline: { lt: new Date() },
      },
      data: {
        status: JobStatus.EXPIRED,
      },
    });

    if (result.count > 0) {
      this.logger.log(`Expired ${result.count} job(s) past deadline`);
    }
  }
}
