import { subject } from '@casl/ability';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { Prisma } from '../../../generated/prisma/client';
import { ApplicationStatus, JobStatus } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { NotificationService } from '../../notification/notification.service';
import { ApplicationFilterDto } from '../dto/application-filter.dto';
import { CreateApplicationDto } from '../dto/create-application.dto';
import { CreateInterviewDto } from '../dto/create-interview.dto';
import { CreateNoteDto } from '../dto/create-note.dto';
import { UpdateApplicationStatusDto } from '../dto/update-status.dto';

/**
 * Service quản lý quy trình ứng tuyển, lịch sử trạng thái, ghi chú nội bộ (chỉ Recruiter xem) và lịch phỏng vấn.
 */
@Injectable()
export class ApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
    private readonly notificationService: NotificationService,
  ) {}

  /** Kiểm tra quyền truy cập đơn ứng tuyển qua CASL (chủ đơn Candidate hoặc Recruiter của công ty). */
  private async assertApplicationAccess(
    user: CurrentUserPayload,
    applicationId: string,
    action: Action,
  ) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            company: {
              include: {
                recruiters: {
                  select: { userId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });

    if (!ability.can(action, subject('Application', application as never))) {
      throw new ForbiddenException(
        'You do not have permission to access this application',
      );
    }

    return application;
  }

  // ==================== Candidate ====================

  /**
   * Ứng viên nộp đơn ứng tuyển vào tin tuyển dụng:
   * - Chặn nếu job chưa APPROVED hoặc đã quá hạn (400)
   * - Chặn ứng tuyển trùng bằng cặp unique (jobId, candidateId) (409)
   * - Chặn nếu cvId không thuộc về ứng viên hiện tại (403)
   * - Lưu snapshot cvId, ghi ApplicationStatusHistory và thông báo cho các recruiter của công ty.
   */
  async apply(userId: string, dto: CreateApplicationDto) {
    const now = new Date();
    const job = await this.prisma.job.findUnique({
      where: { id: dto.jobId },
      include: {
        company: {
          include: {
            recruiters: {
              select: { userId: true },
            },
          },
        },
      },
    });

    if (
      !job ||
      job.status !== JobStatus.APPROVED ||
      (job.deadline && job.deadline <= now)
    ) {
      throw new BadRequestException(
        'Job is not available or deadline has passed',
      );
    }

    const cv = await this.prisma.cvFile.findUnique({
      where: { id: dto.cvId },
    });

    if (!cv) {
      throw new BadRequestException('Không tìm thấy file CV');
    }

    if (cv.candidateId !== userId) {
      throw new ForbiddenException('Bạn không có quyền sử dụng CV này');
    }

    const existing = await this.prisma.application.findUnique({
      where: {
        jobId_candidateId: {
          jobId: dto.jobId,
          candidateId: userId,
        },
      },
    });

    if (existing && existing.status !== ApplicationStatus.WITHDRAWN) {
      throw new ConflictException('Bạn đã ứng tuyển công việc này rồi');
    }

    // Nếu trước đó ứng viên đã rút đơn (WITHDRAWN), cho phép nộp lại bằng cách cập nhật bản ghi cũ và ghi lịch sử WITHDRAWN -> SUBMITTED
    const application = existing
      ? await this.prisma.$transaction(async (tx) => {
          const updated = await tx.application.update({
            where: { id: existing.id },
            data: {
              status: ApplicationStatus.SUBMITTED,
              cvId: dto.cvId,
              coverLetter: dto.coverLetter,
            },
          });

          await tx.applicationStatusHistory.create({
            data: {
              applicationId: existing.id,
              oldStatus: ApplicationStatus.WITHDRAWN,
              newStatus: ApplicationStatus.SUBMITTED,
              changedBy: userId,
            },
          });

          return updated;
        })
      : await this.prisma.$transaction(async (tx) => {
          const created = await tx.application.create({
            data: {
              jobId: dto.jobId,
              candidateId: userId,
              cvId: dto.cvId,
              coverLetter: dto.coverLetter,
              status: ApplicationStatus.SUBMITTED,
            },
          });

          await tx.applicationStatusHistory.create({
            data: {
              applicationId: created.id,
              oldStatus: null,
              newStatus: ApplicationStatus.SUBMITTED,
              changedBy: userId,
            },
          });

          return created;
        });

    await this.notificationService.createMany(
      job.company.recruiters.map((r) => ({
        userId: r.userId,
        title: 'Có ứng viên mới ứng tuyển',
        content: `Ứng viên vừa nộp hồ sơ cho vị trí "${job.title}".`,
      })),
    );

    return application;
  }

  async findMyApplications(userId: string, filter: ApplicationFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.ApplicationWhereInput = {
      candidateId: userId,
      ...(filter.status ? { status: filter.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          job: {
            select: {
              id: true,
              title: true,
              location: true,
              status: true,
              company: {
                select: {
                  id: true,
                  name: true,
                  logoUrl: true,
                },
              },
            },
          },
          cvFile: {
            select: {
              id: true,
              fileName: true,
            },
          },
        },
      }),
      this.prisma.application.count({ where }),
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

  /** Xem chi tiết đơn ứng tuyển của Candidate; tuyệt đối không trả internalNotes của Recruiter. */
  async findMyApplicationById(user: CurrentUserPayload, id: string) {
    await this.assertApplicationAccess(user, id, Action.Read);

    return this.prisma.application.findUnique({
      where: { id },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            location: true,
            company: {
              select: {
                id: true,
                name: true,
                logoUrl: true,
              },
            },
          },
        },
        cvFile: {
          select: {
            id: true,
            fileName: true,
          },
        },
        statusHistories: {
          orderBy: { changedAt: 'asc' },
        },
        interviews: {
          orderBy: { scheduledAt: 'asc' },
        },
      },
    });
  }

  /** Rút đơn ứng tuyển: chỉ cho phép khi trạng thái còn SUBMITTED hoặc REVIEWING; ghi lịch sử và báo recruiter. */
  async withdraw(user: CurrentUserPayload, id: string) {
    const application = await this.assertApplicationAccess(
      user,
      id,
      Action.Update,
    );

    if (
      application.status !== ApplicationStatus.SUBMITTED &&
      application.status !== ApplicationStatus.REVIEWING
    ) {
      throw new BadRequestException(
        'Can only withdraw application in SUBMITTED or REVIEWING status',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.update({
        where: { id },
        data: { status: ApplicationStatus.WITHDRAWN },
      });

      await tx.applicationStatusHistory.create({
        data: {
          applicationId: id,
          oldStatus: application.status,
          newStatus: ApplicationStatus.WITHDRAWN,
          changedBy: user.userId,
        },
      });

      return app;
    });

    await this.notificationService.createMany(
      application.job.company.recruiters.map((r) => ({
        userId: r.userId,
        title: 'Ứng viên đã rút hồ sơ',
        content: `Một ứng viên đã rút đơn ứng tuyển khỏi vị trí "${application.job.title}".`,
      })),
    );

    return updated;
  }

  // ==================== Recruiter ====================

  /** Recruiter xem danh sách ứng viên của một job thuộc công ty mình; chặn recruiter công ty khác (403). */
  async findApplicationsByJob(
    user: CurrentUserPayload,
    jobId: string,
    filter: ApplicationFilterDto,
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
      },
    });

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });
    if (!ability.can(Action.Read, subject('Job', job as never))) {
      throw new ForbiddenException(
        'You do not have permission to view applications for this job',
      );
    }

    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.ApplicationWhereInput = {
      jobId,
      ...(filter.status ? { status: filter.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          candidate: {
            select: {
              id: true,
              email: true,
              candidateProfile: true,
            },
          },
          cvFile: {
            select: {
              id: true,
              fileName: true,
              uploadedAt: true,
            },
          },
        },
      }),
      this.prisma.application.count({ where }),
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

  /** Recruiter xem chi tiết đơn ứng tuyển (gồm hồ sơ, CV, lịch sử trạng thái, ghi chú nội bộ và phỏng vấn). */
  async findApplicationDetailForRecruiter(
    user: CurrentUserPayload,
    id: string,
  ) {
    await this.assertApplicationAccess(user, id, Action.Read);

    return this.prisma.application.findUnique({
      where: { id },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            location: true,
            companyId: true,
          },
        },
        candidate: {
          select: {
            id: true,
            email: true,
            candidateProfile: true,
            candidateSkills: true,
            candidateExperiences: true,
            candidateEducations: true,
            candidateCertificates: true,
          },
        },
        cvFile: true,
        statusHistories: {
          orderBy: { changedAt: 'asc' },
        },
        internalNotes: {
          orderBy: { createdAt: 'desc' },
          include: {
            recruiter: {
              select: { id: true, email: true },
            },
          },
        },
        interviews: {
          orderBy: { scheduledAt: 'asc' },
        },
      },
    });
  }

  /**
   * Recruiter cập nhật trạng thái đơn ứng tuyển (không cho phép đổi về SUBMITTED hoặc WITHDRAWN).
   * Ghi ApplicationStatusHistory và gửi thông báo cho ứng viên.
   */
  async updateStatus(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateApplicationStatusDto,
  ) {
    const application = await this.assertApplicationAccess(
      user,
      id,
      Action.Update,
    );

    if (
      dto.status === ApplicationStatus.SUBMITTED ||
      dto.status === ApplicationStatus.WITHDRAWN
    ) {
      throw new BadRequestException(
        'Recruiter cannot set status to SUBMITTED or WITHDRAWN',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.update({
        where: { id },
        data: { status: dto.status },
      });

      await tx.applicationStatusHistory.create({
        data: {
          applicationId: id,
          oldStatus: application.status,
          newStatus: dto.status,
          changedBy: user.userId,
        },
      });

      if (dto.note) {
        await tx.internalNote.create({
          data: {
            applicationId: id,
            recruiterId: user.userId,
            content: dto.note,
          },
        });
      }

      return app;
    });

    await this.notificationService.create(
      application.candidateId,
      'Cập nhật trạng thái ứng tuyển',
      `Trạng thái ứng tuyển của bạn cho vị trí "${application.job.title}" đã thay đổi thành ${dto.status}.`,
    );

    return updated;
  }

  /** Tạo ghi chú nội bộ cho đơn ứng tuyển (chỉ recruiter cùng công ty xem được). */
  async createNote(user: CurrentUserPayload, id: string, dto: CreateNoteDto) {
    await this.assertApplicationAccess(user, id, Action.Update);

    return this.prisma.internalNote.create({
      data: {
        applicationId: id,
        recruiterId: user.userId,
        content: dto.content,
      },
      include: {
        recruiter: {
          select: { id: true, email: true },
        },
      },
    });
  }

  async getNotes(user: CurrentUserPayload, id: string) {
    await this.assertApplicationAccess(user, id, Action.Read);

    return this.prisma.internalNote.findMany({
      where: { applicationId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        recruiter: {
          select: { id: true, email: true },
        },
      },
    });
  }

  /** Đặt lịch phỏng vấn mới cho ứng viên và gửi thông báo qua NotificationService. */
  async createInterview(
    user: CurrentUserPayload,
    id: string,
    dto: CreateInterviewDto,
  ) {
    const application = await this.assertApplicationAccess(
      user,
      id,
      Action.Update,
    );

    const interview = await this.prisma.interview.create({
      data: {
        applicationId: id,
        scheduledAt: new Date(dto.scheduledAt),
        location: dto.location,
        note: dto.note,
      },
    });

    await this.notificationService.create(
      application.candidateId,
      'Lịch phỏng vấn mới',
      `Bạn có lịch phỏng vấn mới cho vị trí "${application.job.title}" vào lúc ${interview.scheduledAt.toISOString()}.`,
    );

    return interview;
  }

  async getInterviews(user: CurrentUserPayload, id: string) {
    await this.assertApplicationAccess(user, id, Action.Read);

    return this.prisma.interview.findMany({
      where: { applicationId: id },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async getHistory(user: CurrentUserPayload, id: string) {
    await this.assertApplicationAccess(user, id, Action.Read);

    return this.prisma.applicationStatusHistory.findMany({
      where: { applicationId: id },
      orderBy: { changedAt: 'asc' },
      include: {
        changer: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }
}
