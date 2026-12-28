import {
  Body,
  Controller,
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
import { ApplicationFilterDto } from './dto/application-filter.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateApplicationStatusDto } from './dto/update-status.dto';
import { ApplicationService } from './services/application.service';

/**
 * Controller quản lý đơn ứng tuyển cho Candidate và Recruiter (/api/applications).
 */
@ApiTags('Applications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('applications')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  // ==================== Candidate Endpoints ====================

  @Post()
  @Roles(Role.CANDIDATE)
  @ApiOperation({ summary: 'Submit a job application (Candidate)' })
  apply(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateApplicationDto,
  ) {
    return this.applicationService.apply(user.userId, dto);
  }

  @Get('my')
  @Roles(Role.CANDIDATE)
  @ApiOperation({ summary: 'List current candidate applications' })
  findMyApplications(
    @CurrentUser() user: CurrentUserPayload,
    @Query() filter: ApplicationFilterDto,
  ) {
    return this.applicationService.findMyApplications(user.userId, filter);
  }

  @Get('my/:id')
  @Roles(Role.CANDIDATE)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Application'))
  @ApiOperation({ summary: 'Get current candidate application detail' })
  findMyApplicationById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationService.findMyApplicationById(user, id);
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.CANDIDATE)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Application'))
  @ApiOperation({ summary: 'Withdraw an application (Candidate)' })
  withdraw(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationService.withdraw(user, id);
  }

  // ==================== Recruiter Endpoints ====================

  @Get('job/:jobId')
  @Roles(Role.RECRUITER)
  @ApiOperation({ summary: 'List applications for a job (Recruiter)' })
  findApplicationsByJob(
    @CurrentUser() user: CurrentUserPayload,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query() filter: ApplicationFilterDto,
  ) {
    return this.applicationService.findApplicationsByJob(user, jobId, filter);
  }

  @Get(':id')
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Application'))
  @ApiOperation({ summary: 'Get application detail for recruiter' })
  findApplicationDetail(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationService.findApplicationDetailForRecruiter(user, id);
  }

  @Put(':id/status')
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Application'))
  @ApiOperation({ summary: 'Update application status (Recruiter)' })
  updateStatus(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationStatusDto,
  ) {
    return this.applicationService.updateStatus(user, id, dto);
  }

  @Post(':id/notes')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Application'))
  @ApiOperation({ summary: 'Add an internal note (Recruiter)' })
  createNote(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateNoteDto,
  ) {
    return this.applicationService.createNote(user, id, dto);
  }

  @Get(':id/notes')
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Application'))
  @ApiOperation({ summary: 'List internal notes (Recruiter)' })
  getNotes(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationService.getNotes(user, id);
  }

  @Post(':id/interviews')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'Application'))
  @ApiOperation({ summary: 'Schedule an interview (Recruiter)' })
  createInterview(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateInterviewDto,
  ) {
    return this.applicationService.createInterview(user, id, dto);
  }

  @Get(':id/interviews')
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Application'))
  @ApiOperation({ summary: 'List interviews for an application (Recruiter)' })
  getInterviews(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationService.getInterviews(user, id);
  }

  @Get(':id/history')
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Application'))
  @ApiOperation({ summary: 'Get application status history (Recruiter)' })
  getHistory(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationService.getHistory(user, id);
  }
}
