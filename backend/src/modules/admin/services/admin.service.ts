import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import {
  ApplicationStatus,
  CompanyVerificationStatus,
  JobStatus,
  Role,
  UserStatus,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { AdminApplicationFilterDto } from '../dto/application-filter.dto';
import { CompanyFilterDto } from '../dto/company-filter.dto';
import { AdminJobFilterDto } from '../dto/job-filter.dto';
import { RejectReasonDto } from '../dto/reject-company.dto';
import { UserFilterDto } from '../dto/user-filter.dto';

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  googleId: true,
  role: true,
  status: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

/**
 * Service quản trị hệ thống: quản lý user, doanh nghiệp, kiểm duyệt job và thống kê dashboard.
 */
@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ==================== Users ====================

  async findUsers(filter: UserFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      ...(filter.role ? { role: filter.role } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.keyword
        ? {
            email: {
              contains: filter.keyword,
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: SAFE_USER_SELECT,
      }),
      this.prisma.user.count({ where }),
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

  async findUserById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...SAFE_USER_SELECT,
        candidateProfile: true,
        recruiter: {
          include: {
            company: {
              select: { id: true, name: true, verificationStatus: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  /** Khóa tài khoản người dùng; chặn Admin tự khóa chính tài khoản của mình (400). */
  async lockUser(adminId: string, id: string) {
    if (id === adminId) {
      throw new BadRequestException('Cannot lock your own account');
    }

    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.LOCKED },
      select: SAFE_USER_SELECT,
    });
  }

  async unlockUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.ACTIVE },
      select: SAFE_USER_SELECT,
    });
  }

  // ==================== Companies ====================

  async findCompanies(filter: CompanyFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.CompanyWhereInput = {
      ...(filter.verificationStatus
        ? { verificationStatus: filter.verificationStatus }
        : {}),
      ...(filter.keyword
        ? {
            name: {
              contains: filter.keyword,
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.company.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.company.count({ where }),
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

  async verifyCompany(id: string) {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return this.prisma.company.update({
      where: { id },
      data: {
        verificationStatus: CompanyVerificationStatus.VERIFIED,
        rejectedReason: null,
      },
    });
  }

  async rejectCompany(id: string, dto: RejectReasonDto) {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return this.prisma.company.update({
      where: { id },
      data: {
        verificationStatus: CompanyVerificationStatus.REJECTED,
        rejectedReason: dto.reason,
      },
    });
  }

  /** Khóa doanh nghiệp vi phạm (isLocked = true), khiến các tin tuyển dụng của công ty bị ẩn khỏi public. */
  async lockCompany(id: string) {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return this.prisma.company.update({
      where: { id },
      data: { isLocked: true },
    });
  }

  // ==================== Jobs ====================

  async findJobs(filter: AdminJobFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.companyId ? { companyId: filter.companyId } : {}),
      ...(filter.keyword
        ? {
            title: {
              contains: filter.keyword,
              mode: 'insensitive',
            },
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
              isLocked: true,
            },
          },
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
    });
  }

  async rejectJob(id: string, dto: RejectReasonDto) {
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
    });
  }

  /** Ẩn tin tuyển dụng đang APPROVED bằng cách chuyển trạng thái sang ARCHIVED. */
  async hideJob(id: string) {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.status !== JobStatus.APPROVED) {
      throw new BadRequestException('Only APPROVED jobs can be hidden');
    }

    return this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.ARCHIVED },
    });
  }

  // ==================== Dashboard ====================

  /** Tổng hợp số liệu Dashboard cho Admin bằng groupBy (theo status, AiTargetType) và thống kê 30 ngày gần nhất. */
  async getDashboard() {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalCandidates,
      totalRecruiters,
      totalCompanies,
      totalJobs,
      totalApplications,
      activeJobs,
      pendingJobs,
      pendingCompanies,
      applicationsByStatusRaw,
      jobsByStatusRaw,
      aiUsageRaw,
      recentApplications,
      recentApplications30d,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: Role.CANDIDATE } }),
      this.prisma.user.count({ where: { role: Role.RECRUITER } }),
      this.prisma.company.count(),
      this.prisma.job.count(),
      this.prisma.application.count(),
      this.prisma.job.count({
        where: {
          status: JobStatus.APPROVED,
          OR: [{ deadline: null }, { deadline: { gt: now } }],
        },
      }),
      this.prisma.job.count({ where: { status: JobStatus.PENDING } }),
      this.prisma.company.count({
        where: { verificationStatus: CompanyVerificationStatus.PENDING },
      }),
      this.prisma.application.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.job.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.aiAnalysisHistory.groupBy({
        by: ['targetType'],
        _count: { _all: true },
      }),
      this.prisma.application.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          createdAt: true,
          job: { select: { id: true, title: true } },
          candidate: { select: { id: true, email: true } },
        },
      }),
      this.prisma.application.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const applicationsByStatus = applicationsByStatusRaw.map((item) => ({
      status: item.status,
      count: item._count._all,
    }));

    const jobsByStatus = jobsByStatusRaw.map((item) => ({
      status: item.status,
      count: item._count._all,
    }));

    const aiByTargetType = aiUsageRaw.map((item) => ({
      targetType: item.targetType,
      count: item._count._all,
    }));
    const aiTotalCalls = aiByTargetType.reduce(
      (sum, item) => sum + item.count,
      0,
    );

    const recentActivity = recentApplications.map((app) => ({
      applicationId: app.id,
      status: app.status,
      createdAt: app.createdAt,
      jobId: app.job.id,
      jobTitle: app.job.title,
      candidateId: app.candidate.id,
      candidateEmail: app.candidate.email,
    }));

    const dailyMap = new Map<string, number>();
    for (const app of recentApplications30d) {
      const day = app.createdAt.toISOString().slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1);
    }
    const recruitmentByTime = Array.from(dailyMap.entries()).map(
      ([date, count]) => ({ date, count }),
    );

    return {
      totalCandidates,
      totalRecruiters,
      totalCompanies,
      totalJobs,
      totalApplications,
      activeJobs,
      pendingJobs,
      pendingCompanies,
      applicationsByStatus,
      jobsByStatus,
      aiUsage: {
        totalCalls: aiTotalCalls,
        byTargetType: aiByTargetType,
      },
      recentActivity,
      recruitmentByTime,
    };
  }

  /**
   * Lấy danh sách toàn bộ đơn ứng tuyển trong hệ thống (phân trang, lọc theo status/jobId/candidateId/keyword).
   * Dùng cho trang quản trị /admin/applications.
   */
  async findApplications(filter: AdminApplicationFilterDto) {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.ApplicationWhereInput = {};
    if (filter.status) {
      where.status = filter.status;
    }
    if (filter.jobId) {
      where.jobId = filter.jobId;
    }
    if (filter.candidateId) {
      where.candidateId = filter.candidateId;
    }
    if (filter.keyword?.trim()) {
      const kw = filter.keyword.trim();
      where.OR = [
        { job: { title: { contains: kw, mode: 'insensitive' } } },
        { candidate: { email: { contains: kw, mode: 'insensitive' } } },
        {
          candidate: {
            candidateProfile: {
              fullName: { contains: kw, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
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
                },
              },
            },
          },
          candidate: {
            select: {
              id: true,
              email: true,
              candidateProfile: {
                select: {
                  fullName: true,
                  phone: true,
                  title: true,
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
      items: items.map(({ cvFile, ...rest }) => ({
        ...rest,
        cv: cvFile,
      })),
      total,
      page,
      limit,
    };
  }

  /**
   * Lấy chi tiết một đơn ứng tuyển bất kỳ cho Admin (bao gồm lịch sử trạng thái và lịch phỏng vấn).
   */
  async findApplicationDetail(id: string) {
    const application = await this.prisma.application.findUnique({
      where: { id },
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
              },
            },
          },
        },
        candidate: {
          select: {
            id: true,
            email: true,
            candidateProfile: {
              select: {
                fullName: true,
                phone: true,
                title: true,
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
          orderBy: { changedAt: 'desc' },
        },
        interviews: {
          orderBy: { scheduledAt: 'asc' },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Không tìm thấy đơn ứng tuyển');
    }

    const { cvFile, statusHistories, ...rest } = application;
    return {
      ...rest,
      cv: cvFile,
      statusHistory: statusHistories,
    };
  }
}
