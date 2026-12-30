import { subject } from '@casl/ability';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { createReadStream, existsSync } from 'fs';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { Prisma } from '../../../generated/prisma/client';
import { ApplicationStatus, JobStatus } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { MailService } from '../../auth/services/mail.service';
import { NotificationService } from '../../notification/notification.service';
import { ApplicationFilterDto } from '../dto/application-filter.dto';
import { CreateApplicationDto } from '../dto/create-application.dto';
import { CreateInterviewDto } from '../dto/create-interview.dto';
import { CreateNoteDto } from '../dto/create-note.dto';
import { UpdateInterviewDto } from '../dto/update-interview.dto';
import { UpdateApplicationStatusDto } from '../dto/update-status.dto';

const STATUS_LABEL_VI: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Đã nộp',
  REVIEWING: 'Đang xem xét',
  SHORTLISTED: 'Vào danh sách ngắn',
  INTERVIEW: 'Phỏng vấn',
  OFFERED: 'Đã đề nghị',
  HIRED: 'Đã tuyển',
  REJECTED: 'Từ chối',
  WITHDRAWN: 'Đã rút đơn',
};

/**
 * Service quản lý quy trình ứng tuyển, lịch sử trạng thái, ghi chú nội bộ (chỉ Recruiter xem) và lịch phỏng vấn.
 */
@Injectable()
export class ApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
    private readonly notificationService: NotificationService,
    private readonly mailService: MailService,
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
        candidate: {
          select: {
            email: true,
            candidateProfile: {
              select: { fullName: true },
            },
          },
        },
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

    // Nếu trước đó ứng viên đã rút đơn (WITHDRAWN), cho phép nộp lại bằng cách cập nhật bản ghi cũ và ghi lịch sử WITHDRAWN -> SUBMITTED.
    // Endpoint POST /applications trả HTTP 201 theo chuẩn NestJS POST cho cả tạo mới và ứng tuyển lại.
    const isReapply = Boolean(existing);
    const application = existing
      ? await this.prisma.$transaction(async (tx) => {
          const updated = await tx.application.update({
            where: { id: existing.id },
            data: {
              status: ApplicationStatus.SUBMITTED,
              cvId: dto.cvId,
              coverLetter: dto.coverLetter ?? existing.coverLetter,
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
        title: isReapply
          ? 'Ứng viên đã ứng tuyển lại'
          : 'Có ứng viên mới ứng tuyển',
        content: isReapply
          ? `Ứng viên vừa ứng tuyển lại cho vị trí "${job.title}".`
          : `Ứng viên vừa nộp hồ sơ cho vị trí "${job.title}".`,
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
            candidateProjects: true,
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
   * Recruiter tải file CV đã nộp của đơn ứng tuyển (dùng đúng snapshot `application.cvId`).
   * Kiểm tra quyền qua CASL (chỉ recruiter thuộc công ty sở hữu job mới được tải) và chuẩn hóa tên file UTF-8.
   */
  async downloadApplicationCv(user: CurrentUserPayload, id: string) {
    const application = await this.assertApplicationAccess(
      user,
      id,
      Action.Read,
    );

    const cv = await this.prisma.cvFile.findUnique({
      where: { id: application.cvId },
    });

    if (!cv || !existsSync(cv.filePath)) {
      throw new NotFoundException('Không tìm thấy file CV trên hệ thống');
    }

    const stream = createReadStream(cv.filePath);
    return {
      fileName: cv.fileName,
      stream: new StreamableFile(stream),
    };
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

    const statusLabelVi = STATUS_LABEL_VI[dto.status] ?? dto.status;
    await this.notificationService.create(
      application.candidateId,
      'Cập nhật trạng thái ứng tuyển',
      `Trạng thái ứng tuyển của bạn cho vị trí "${application.job.title}" đã thay đổi thành ${statusLabelVi}.`,
    );

    if (application.candidate?.email) {
      await this.mailService.sendApplicationStatusEmail({
        to: application.candidate.email,
        candidateName: application.candidate.candidateProfile?.fullName,
        jobTitle: application.job.title,
        companyName: application.job.company.name,
        newStatus: dto.status,
        applicationId: id,
        note: dto.note,
      });
    }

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

  /** Định dạng thời gian hiển thị trong thông báo in-app theo múi giờ Việt Nam. */
  private formatDateTimeVi(date: Date): string {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  /** Kiểm tra thời gian phỏng vấn phải lớn hơn thời điểm hiện tại. */
  private validateFutureScheduledAt(scheduledAt: string) {
    const parsed = new Date(scheduledAt);
    if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
      throw new BadRequestException(
        'Thời gian phỏng vấn phải lớn hơn thời điểm hiện tại',
      );
    }
  }

  /** Đặt lịch phỏng vấn mới cho ứng viên, gửi Notification in-app và gửi email qua SMTP. */
  async createInterview(
    user: CurrentUserPayload,
    id: string,
    dto: CreateInterviewDto,
  ) {
    this.validateFutureScheduledAt(dto.scheduledAt);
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

    const timeStr = this.formatDateTimeVi(interview.scheduledAt);
    const locationPart = interview.location
      ? ` — Địa điểm/Link: ${interview.location}`
      : '';
    await this.notificationService.create(
      application.candidateId,
      'Lịch phỏng vấn mới',
      `Bạn có lịch phỏng vấn mới cho vị trí "${application.job.title}" vào lúc ${timeStr}${locationPart}.`,
    );

    if (application.candidate?.email) {
      await this.mailService.sendInterviewEmail({
        to: application.candidate.email,
        candidateName: application.candidate.candidateProfile?.fullName,
        jobTitle: application.job.title,
        companyName: application.job.company.name,
        scheduledAt: interview.scheduledAt,
        location: interview.location,
        note: interview.note,
        applicationId: id,
        action: 'created',
      });
    }

    return interview;
  }

  /** Cập nhật lịch phỏng vấn của đơn ứng tuyển (chỉ Recruiter thuộc công ty sở hữu job). */
  async updateInterview(
    user: CurrentUserPayload,
    applicationId: string,
    interviewId: string,
    dto: UpdateInterviewDto,
  ) {
    if (dto.scheduledAt) {
      this.validateFutureScheduledAt(dto.scheduledAt);
    }
    const application = await this.assertApplicationAccess(
      user,
      applicationId,
      Action.Update,
    );

    const existing = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });

    if (!existing || existing.applicationId !== applicationId) {
      throw new NotFoundException(
        'Không tìm thấy lịch phỏng vấn thuộc đơn ứng tuyển này',
      );
    }

    const updated = await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        scheduledAt: dto.scheduledAt
          ? new Date(dto.scheduledAt)
          : existing.scheduledAt,
        location: dto.location !== undefined ? dto.location : existing.location,
        note: dto.note !== undefined ? dto.note : existing.note,
      },
    });

    const timeStr = this.formatDateTimeVi(updated.scheduledAt);
    const locationPart = updated.location
      ? ` — Địa điểm/Link: ${updated.location}`
      : '';
    await this.notificationService.create(
      application.candidateId,
      'Cập nhật lịch phỏng vấn',
      `Lịch phỏng vấn cho vị trí "${application.job.title}" đã được cập nhật sang ${timeStr}${locationPart}.`,
    );

    if (application.candidate?.email) {
      await this.mailService.sendInterviewEmail({
        to: application.candidate.email,
        candidateName: application.candidate.candidateProfile?.fullName,
        jobTitle: application.job.title,
        companyName: application.job.company.name,
        scheduledAt: updated.scheduledAt,
        location: updated.location,
        note: updated.note,
        applicationId,
        action: 'updated',
      });
    }

    return updated;
  }

  /** Xóa lịch phỏng vấn của đơn ứng tuyển, gửi Notification và email hủy lịch cho ứng viên. */
  async deleteInterview(
    user: CurrentUserPayload,
    applicationId: string,
    interviewId: string,
  ) {
    const application = await this.assertApplicationAccess(
      user,
      applicationId,
      Action.Update,
    );

    const existing = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });

    if (!existing || existing.applicationId !== applicationId) {
      throw new NotFoundException(
        'Không tìm thấy lịch phỏng vấn thuộc đơn ứng tuyển này',
      );
    }

    await this.prisma.interview.delete({
      where: { id: interviewId },
    });

    const timeStr = this.formatDateTimeVi(existing.scheduledAt);
    await this.notificationService.create(
      application.candidateId,
      'Hủy lịch phỏng vấn',
      `Lịch phỏng vấn vị trí "${application.job.title}" vào lúc ${timeStr} đã được hủy.`,
    );

    if (application.candidate?.email) {
      await this.mailService.sendInterviewEmail({
        to: application.candidate.email,
        candidateName: application.candidate.candidateProfile?.fullName,
        jobTitle: application.job.title,
        companyName: application.job.company.name,
        scheduledAt: existing.scheduledAt,
        location: existing.location,
        note: existing.note,
        applicationId,
        action: 'cancelled',
      });
    }

    return { deleted: true, id: interviewId };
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
