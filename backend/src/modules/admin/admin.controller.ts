import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../core/guards/jwt-auth.guard';
import { RolesGuard } from '../../core/guards/roles.guard';
import { Role } from '../../generated/prisma/enums';
import { AdminApplicationFilterDto } from './dto/application-filter.dto';
import { CompanyFilterDto } from './dto/company-filter.dto';
import { AdminJobFilterDto } from './dto/job-filter.dto';
import { RejectReasonDto } from './dto/reject-company.dto';
import { UserFilterDto } from './dto/user-filter.dto';
import { AdminService } from './services/admin.service';

/**
 * Controller dành riêng cho Admin (@Roles(Role.ADMIN), ParseUUIDPipe) quản lý người dùng, công ty, job và dashboard (/api/admin).
 */
@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // ==================== Users ====================

  @Get('users')
  @ApiOperation({ summary: 'List users with pagination and filters' })
  findUsers(@Query() filter: UserFilterDto) {
    return this.adminService.findUsers(filter);
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user detail by ID' })
  findUserById(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.findUserById(id);
  }

  @Put('users/:id/lock')
  @ApiOperation({ summary: 'Lock a user account' })
  lockUser(
    @CurrentUser() admin: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminService.lockUser(admin.userId, id);
  }

  @Put('users/:id/unlock')
  @ApiOperation({ summary: 'Unlock a user account' })
  unlockUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.unlockUser(id);
  }

  // ==================== Companies ====================

  @Get('companies')
  @ApiOperation({ summary: 'List companies with pagination and filters' })
  findCompanies(@Query() filter: CompanyFilterDto) {
    return this.adminService.findCompanies(filter);
  }

  @Put('companies/:id/verify')
  @ApiOperation({ summary: 'Verify a company' })
  verifyCompany(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.verifyCompany(id);
  }

  @Put('companies/:id/reject')
  @ApiOperation({ summary: 'Reject a company' })
  rejectCompany(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.adminService.rejectCompany(id, dto);
  }

  @Put('companies/:id/lock')
  @ApiOperation({ summary: 'Lock a company due to policy violation' })
  lockCompany(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.lockCompany(id);
  }

  // ==================== Jobs ====================

  @Get('jobs')
  @ApiOperation({ summary: 'List all jobs with pagination and filters' })
  findJobs(@Query() filter: AdminJobFilterDto) {
    return this.adminService.findJobs(filter);
  }

  @Put('jobs/:id/approve')
  @ApiOperation({ summary: 'Approve a PENDING job' })
  approveJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.approveJob(id);
  }

  @Put('jobs/:id/reject')
  @ApiOperation({ summary: 'Reject a PENDING job' })
  rejectJob(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.adminService.rejectJob(id, dto);
  }

  @Put('jobs/:id/hide')
  @ApiOperation({ summary: 'Hide an APPROVED job (archive)' })
  hideJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.hideJob(id);
  }

  // ==================== Dashboard ====================

  @Get('dashboard')
  @ApiOperation({ summary: 'Get system statistics for admin dashboard' })
  getDashboard() {
    return this.adminService.getDashboard();
  }

  // ==================== Applications ====================

  @Get('applications')
  @ApiOperation({ summary: 'List all applications with pagination and filters' })
  findApplications(@Query() filter: AdminApplicationFilterDto) {
    return this.adminService.findApplications(filter);
  }

  @Get('applications/:id')
  @ApiOperation({ summary: 'Get application detail for admin' })
  findApplicationDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.findApplicationDetail(id);
  }
}
