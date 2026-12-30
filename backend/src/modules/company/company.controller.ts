import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname } from 'path';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../core/guards/jwt-auth.guard';
import { RolesGuard } from '../../core/guards/roles.guard';
import { Action } from '../../core/security/casl/action.enum';
import { CheckPolicies } from '../../core/security/casl/check-policies.decorator';
import { PoliciesGuard } from '../../core/security/casl/policies.guard';
import { Role } from '../../generated/prisma/enums';
import { CreateCompanyDto } from './dto/create-company.dto';
import { InviteRecruiterDto } from './dto/invite-recruiter.dto';
import { QueryCompanyDto } from './dto/query-company.dto';
import { RejectCompanyDto } from './dto/reject-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { CompanyService } from './services/company.service';

const LOGO_UPLOAD_DIR = 'uploads/company-logo';
const ALLOWED_LOGO_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024;

/**
 * Controller quản lý doanh nghiệp: xem public (VERIFIED), đăng ký/cập nhật/recruiter và xác thực bởi Admin (/api/companies).
 */
@ApiTags('Companies')
@Controller('companies')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  // ==================== Public & Static Routes First ====================

  @Get()
  @ApiOperation({ summary: 'List verified companies (public)' })
  findPublicCompanies(@Query() query: QueryCompanyDto) {
    return this.companyService.findPublicCompanies(query);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current recruiter company' })
  getMyCompany(@CurrentUser() user: CurrentUserPayload) {
    return this.companyService.getMyCompany(user.userId);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all companies for admin' })
  findAllForAdmin(@Query() query: QueryCompanyDto) {
    return this.companyService.findAllCompaniesForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get verified company detail (public)' })
  findPublicCompanyById(@Param('id', ParseUUIDPipe) id: string) {
    return this.companyService.findPublicCompanyById(id);
  }

  // ==================== Recruiter Endpoints ====================

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register a new company (PENDING verification)' })
  createCompany(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateCompanyDto,
  ) {
    return this.companyService.createCompany(user.userId, dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Company'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update company profile' })
  updateCompany(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.companyService.updateCompany(user, id, dto);
  }

  @Get(':id/logo')
  @ApiOperation({ summary: 'Get company logo image stream (public)' })
  async getLogo(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { contentType, stream } = await this.companyService.getLogoStream(id);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return stream;
  }

  @Post(':id/logo')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER, Role.ADMIN)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Company'))
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'Upload company logo (.png, .jpg, .jpeg, max 2MB)' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          mkdirSync(LOGO_UPLOAD_DIR, { recursive: true });
          cb(null, LOGO_UPLOAD_DIR);
        },
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase();
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
      limits: { fileSize: MAX_LOGO_SIZE_BYTES },
      fileFilter: (_req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        if (!ALLOWED_LOGO_EXTENSIONS.includes(ext)) {
          return cb(
            new BadRequestException(
              'Chỉ chấp nhận file ảnh định dạng .png, .jpg hoặc .jpeg',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  uploadLogo(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.companyService.uploadLogo(user, id, file);
  }

  @Get(':id/recruiters')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER, Role.ADMIN)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Company'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List recruiters belonging to company' })
  getRecruiters(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.companyService.getCompanyRecruiters(user, id);
  }

  @Post(':id/recruiters')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER, Role.ADMIN)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Company'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a recruiter to company by email' })
  inviteRecruiter(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteRecruiterDto,
  ) {
    return this.companyService.inviteRecruiter(user, id, dto);
  }

  @Delete(':id/recruiters/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER, Role.ADMIN)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Company'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a recruiter from company' })
  removeRecruiter(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.companyService.removeRecruiter(user, id, userId);
  }

  // ==================== Admin Endpoints ====================

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify a company (Admin)' })
  verifyCompany(@Param('id', ParseUUIDPipe) id: string) {
    return this.companyService.verifyCompany(id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a company (Admin)' })
  rejectCompany(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectCompanyDto,
  ) {
    return this.companyService.rejectCompany(id, dto);
  }
}
