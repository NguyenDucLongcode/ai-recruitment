import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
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
import { AnalyzeCvDto } from './dto/analyze-cv.dto';
import { MatchCvJobDto } from './dto/match-cv-job.dto';
import { RankingQueryDto } from './dto/ranking-query.dto';
import { AiService } from './services/ai.service';

/**
 * Controller cung cấp các endpoint AI cho Candidate (phân tích/đánh giá CV, gợi ý việc) và Recruiter (parse JD, matching, ranking).
 * Kết quả AI luôn trả bằng tiếng Việt cố định theo yêu cầu đồ án.
 */
@ApiTags('AI')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // ==================== CV Analysis (Candidate & Recruiter) ====================

  @Get('cv/:cvId/analysis')
  @Roles(Role.CANDIDATE, Role.RECRUITER)
  @ApiOperation({
    summary: 'Get latest cached AI analysis & evaluation for a CV',
  })
  getCvAnalysisCache(
    @CurrentUser() user: CurrentUserPayload,
    @Param('cvId', ParseUUIDPipe) cvId: string,
  ) {
    return this.aiService.getCvAnalysisCache(user, cvId);
  }

  @Post('cv/:cvId/analyze')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.CANDIDATE, Role.RECRUITER)
  @ApiOperation({ summary: 'Analyze CV content using AI (AI-CAN-01)' })
  analyzeCv(
    @CurrentUser() user: CurrentUserPayload,
    @Param('cvId', ParseUUIDPipe) cvId: string,
    @Body() dto?: AnalyzeCvDto,
  ) {
    return this.aiService.analyzeCv(user, cvId, dto);
  }

  @Post('cv/:cvId/evaluate')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.CANDIDATE, Role.RECRUITER)
  @ApiOperation({ summary: 'Evaluate CV quality using AI (AI-CAN-02)' })
  evaluateCv(
    @CurrentUser() user: CurrentUserPayload,
    @Param('cvId', ParseUUIDPipe) cvId: string,
  ) {
    return this.aiService.evaluateCv(user, cvId);
  }

  @Get('jobs/suggest')
  @Roles(Role.CANDIDATE)
  @ApiQuery({ name: 'cvId', required: false, type: String })
  @ApiOperation({ summary: 'Suggest matching jobs for candidate (AI-CAN-03)' })
  suggestJobs(
    @CurrentUser() user: CurrentUserPayload,
    @Query('cvId', new ParseUUIDPipe({ optional: true })) cvId?: string,
  ) {
    return this.aiService.suggestJobs(user, cvId);
  }

  // ==================== Recruiter AI ====================

  @Post('job/:jobId/parse')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Job'))
  @ApiOperation({ summary: 'Parse Job Description using AI (AI-REC-01)' })
  parseJob(
    @CurrentUser() user: CurrentUserPayload,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.aiService.parseJob(user, jobId);
  }

  @Post('match')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Job'))
  @ApiOperation({ summary: 'Match CV against Job using AI (AI-REC-02)' })
  matchCvJob(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: MatchCvJobDto,
  ) {
    return this.aiService.matchCvJob(user, dto);
  }

  @Get('match/ranking')
  @Roles(Role.RECRUITER)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'Job'))
  @ApiOperation({
    summary: 'Rank job applications by AI match score (AI-REC-03)',
  })
  getMatchRanking(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: RankingQueryDto,
  ) {
    return this.aiService.getMatchRanking(user, query);
  }
}
