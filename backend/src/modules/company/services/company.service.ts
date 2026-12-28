import { subject } from '@casl/ability';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { promises as fsPromises } from 'fs';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Action } from '../../../core/security/casl/action.enum';
import { CaslAbilityFactory } from '../../../core/security/casl/casl-ability.factory';
import { Prisma } from '../../../generated/prisma/client';
import {
  CompanyVerificationStatus,
  Role,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { CreateCompanyDto } from '../dto/create-company.dto';
import { InviteRecruiterDto } from '../dto/invite-recruiter.dto';
import { QueryCompanyDto } from '../dto/query-company.dto';
import { RejectCompanyDto } from '../dto/reject-company.dto';
import { UpdateCompanyDto } from '../dto/update-company.dto';

/**
 * Service quản lý doanh nghiệp, thành viên recruiter và luồng xác thực doanh nghiệp.
 */
@Injectable()
export class CompanyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly caslAbilityFactory: CaslAbilityFactory,
  ) {}

  /** Kiểm tra công ty tồn tại và quyền thao tác của user qua CASL (recruiter thuộc công ty hoặc ADMIN). */
  private async assertCompanyAccess(
    user: CurrentUserPayload,
    companyId: string,
    action: Action,
  ) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      include: {
        recruiters: {
          select: { userId: true },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });

    if (!ability.can(action, subject('Company', company as never))) {
      throw new ForbiddenException(
        'You do not have permission to access this company',
      );
    }

    return company;
  }

  // ==================== Public ====================

  /** Lấy danh sách công ty đã VERIFIED cho trang public (phân trang, tìm kiếm theo tên). */
  async findPublicCompanies(query: QueryCompanyDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.CompanyWhereInput = {
      verificationStatus: CompanyVerificationStatus.VERIFIED,
      ...(query.search
        ? {
            name: {
              contains: query.search,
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

  async findPublicCompanyById(id: string) {
    const company = await this.prisma.company.findFirst({
      where: {
        id,
        verificationStatus: CompanyVerificationStatus.VERIFIED,
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return company;
  }

  // ==================== Recruiter ====================

  /** Đăng ký công ty mới (trạng thái PENDING) và gắn recruiter hiện tại vào bảng recruiters; ném 409 nếu đã thuộc công ty khác. */
  async createCompany(userId: string, dto: CreateCompanyDto) {
    const existingRecruiter = await this.prisma.recruiter.findUnique({
      where: { userId },
    });

    if (existingRecruiter) {
      throw new ConflictException('Recruiter already belongs to a company');
    }

    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: dto.name,
          description: dto.description,
          address: dto.address,
          contactEmail: dto.contactEmail,
          verificationStatus: CompanyVerificationStatus.PENDING,
        },
      });

      await tx.recruiter.create({
        data: {
          userId,
          companyId: company.id,
        },
      });

      return company;
    });
  }

  async getMyCompany(userId: string) {
    const recruiter = await this.prisma.recruiter.findUnique({
      where: { userId },
      include: { company: true },
    });

    return recruiter?.company ?? null;
  }

  async updateCompany(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateCompanyDto,
  ) {
    await this.assertCompanyAccess(user, id, Action.Update);

    return this.prisma.company.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        address: dto.address,
        contactEmail: dto.contactEmail,
      },
    });
  }

  /** Upload logo mới và xóa file logo cũ trên đĩa nếu có; tự xóa file mới nếu kiểm tra quyền thất bại. */
  async uploadLogo(
    user: CurrentUserPayload,
    id: string,
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Logo file is required');
    }

    try {
      const company = await this.assertCompanyAccess(user, id, Action.Update);
      const logoUrl = `/${file.path.replace(/\\/g, '/')}`;

      const updated = await this.prisma.company.update({
        where: { id },
        data: { logoUrl },
      });

      if (company.logoUrl) {
        const oldPath = company.logoUrl.replace(/^\//, '');
        if (oldPath !== file.path.replace(/\\/g, '/')) {
          await fsPromises.unlink(oldPath).catch(() => undefined);
        }
      }

      return updated;
    } catch (error) {
      await fsPromises.unlink(file.path).catch(() => undefined);
      throw error;
    }
  }

  async getCompanyRecruiters(user: CurrentUserPayload, companyId: string) {
    await this.assertCompanyAccess(user, companyId, Action.Read);

    return this.prisma.recruiter.findMany({
      where: { companyId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Thêm một tài khoản RECRUITER khác vào công ty theo email; ném 400 nếu sai vai trò hoặc 409 nếu đã thuộc công ty khác. */
  async inviteRecruiter(
    user: CurrentUserPayload,
    companyId: string,
    dto: InviteRecruiterDto,
  ) {
    await this.assertCompanyAccess(user, companyId, Action.Update);

    const targetUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!targetUser || targetUser.role !== Role.RECRUITER) {
      throw new BadRequestException(
        'User not found or does not have RECRUITER role',
      );
    }

    const existingMembership = await this.prisma.recruiter.findUnique({
      where: { userId: targetUser.id },
    });

    if (existingMembership) {
      throw new ConflictException('Recruiter already belongs to a company');
    }

    return this.prisma.recruiter.create({
      data: {
        userId: targetUser.id,
        companyId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
          },
        },
      },
    });
  }

  /** Xóa recruiter khỏi công ty; chặn xóa nếu đây là recruiter cuối cùng của công ty. */
  async removeRecruiter(
    user: CurrentUserPayload,
    companyId: string,
    targetUserId: string,
  ) {
    await this.assertCompanyAccess(user, companyId, Action.Update);

    const membership = await this.prisma.recruiter.findFirst({
      where: {
        companyId,
        userId: targetUserId,
      },
    });

    if (!membership) {
      throw new NotFoundException('Recruiter not found in this company');
    }

    const recruiterCount = await this.prisma.recruiter.count({
      where: { companyId },
    });

    if (recruiterCount <= 1) {
      throw new BadRequestException(
        'Cannot remove the last recruiter from the company',
      );
    }

    await this.prisma.recruiter.delete({
      where: { id: membership.id },
    });

    return { message: 'Recruiter removed from company successfully' };
  }

  // ==================== Admin ====================

  async findAllCompaniesForAdmin(query: QueryCompanyDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.CompanyWhereInput = {
      ...(query.verificationStatus
        ? { verificationStatus: query.verificationStatus }
        : {}),
      ...(query.search
        ? {
            name: {
              contains: query.search,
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

  /** Admin xác thực công ty (VERIFIED) và xóa lý do từ chối cũ. */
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

  /** Admin từ chối công ty (REJECTED) kèm lý do. */
  async rejectCompany(id: string, dto: RejectCompanyDto) {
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
}
