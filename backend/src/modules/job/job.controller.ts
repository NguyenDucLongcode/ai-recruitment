import {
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
import { Action } from '../../core/security/casl/action.enum';
import { CheckPolicies } from '../../core/security/casl/check-policies.decorator';
import { PoliciesGuard } from '../../core/security/casl/policies.guard';
import { Role } from '../../generated/prisma/enums';
import { CreateJobDto } from './dto/create-job.dto';
import { JobFilterDto } from './dto/job-filter.dto';
import { RejectJobDto } from './dto/reject-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { JobService } from './services/job.service';

/**
 * Controller quản lý tin tuyển dụng cho Public, Recruiter và Admin (/api/jobs).
 */
@ApiTags('Jobs')
@Controller('jobs')
export class JobController {
  constructor(private readonly jobService: JobService) {}

  // ==================== Public & Static Routes First ====================

  @Get()
  @ApiOperation({ summary: 'Search and filter approved jobs (public)' })
  findPublicJobs(@Query() filter: JobFilterDto) {
    return this.jobService.findPublicJobs(filter);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List jobs of current recruiter company' })
  findMyJobs(
    @CurrentUser() user: CurrentUserPayload,
    @Query() filter: JobFilterDto,
  ) {
    return this.jobService.findMyJobs(user.userId, filter);
  }

  @Get('me/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Job'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get job detail of current recruiter company' })
  findMyJobById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobService.findMyJobById(user, id);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all jobs for admin' })
  findAllForAdmin(@Query() filter: JobFilterDto) {
    return this.jobService.findAllJobsForAdmin(filter);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get approved job detail (public)' })
  findPublicJobById(@Param('id', ParseUUIDPipe) id: string) {
    return this.jobService.findPublicJobById(id);
  }

  // ==================== Recruiter Endpoints ====================

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new job posting (DRAFT)' })
  createJob(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateJobDto,
  ) {
    return this.jobService.createJob(user.userId, dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Job'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a job (APPROVED resets to DRAFT)' })
  updateJob(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobService.updateJob(user, id, dto);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Job'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit a DRAFT job for admin approval (PENDING)' })
  submitJob(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobService.submitJob(user, id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Job'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Archive a job posting' })
  archiveJob(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobService.archiveJob(user, id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard, PoliciesGuard)
  @Roles(Role.RECRUITER)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'Job'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soft-delete (archive) a job posting' })
  deleteJob(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobService.deleteJob(user, id);
  }

  // ==================== Admin Endpoints ====================

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve a PENDING job (Admin)' })
  approveJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.jobService.approveJob(id);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a PENDING job (Admin)' })
  rejectJob(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectJobDto,
  ) {
    return this.jobService.rejectJob(id, dto);
  }
}
