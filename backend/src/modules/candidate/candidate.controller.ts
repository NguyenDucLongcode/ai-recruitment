import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import type { Response } from 'express';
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
import { CreateCertificateDto } from './dto/create-certificate.dto';
import { CreateEducationDto } from './dto/create-education.dto';
import { CreateExperienceDto } from './dto/create-experience.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { CreateSkillDto } from './dto/create-skill.dto';
import { UpdateCertificateDto } from './dto/update-certificate.dto';
import { UpdateEducationDto } from './dto/update-education.dto';
import { UpdateExperienceDto } from './dto/update-experience.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { UpdateSkillDto } from './dto/update-skill.dto';
import { CandidateService } from './services/candidate.service';

const CV_UPLOAD_DIR = 'uploads/cv';
const ALLOWED_CV_EXTENSIONS = ['.pdf', '.docx'];
const MAX_CV_SIZE_BYTES = 10 * 1024 * 1024;

/**
 * Controller quản lý hồ sơ, kỹ năng, kinh nghiệm, học vấn, chứng chỉ và CV của ứng viên (/api/candidate).
 */
@ApiTags('Candidate')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.CANDIDATE)
@Controller('candidate')
export class CandidateController {
  constructor(private readonly candidateService: CandidateService) {}

  // ==================== Profile ====================

  @Get('profile')
  @ApiOperation({ summary: 'Get current candidate profile' })
  getProfile(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getProfile(user.userId);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Create or update current candidate profile' })
  updateProfile(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.candidateService.updateProfile(user.userId, dto);
  }

  // ==================== Skills ====================

  @Get('skills')
  @ApiOperation({ summary: 'List candidate skills' })
  getSkills(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getSkills(user.userId);
  }

  @Post('skills')
  @ApiOperation({ summary: 'Add a skill' })
  createSkill(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateSkillDto,
  ) {
    return this.candidateService.createSkill(user.userId, dto);
  }

  @Put('skills/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'CandidateSkill'))
  @ApiOperation({ summary: 'Update a skill' })
  updateSkill(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSkillDto,
  ) {
    return this.candidateService.updateSkill(user, id, dto);
  }

  @Delete('skills/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'CandidateSkill'))
  @ApiOperation({ summary: 'Delete a skill' })
  deleteSkill(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.deleteSkill(user, id);
  }

  // ==================== Experiences ====================

  @Get('experiences')
  @ApiOperation({ summary: 'List candidate experiences' })
  getExperiences(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getExperiences(user.userId);
  }

  @Post('experiences')
  @ApiOperation({ summary: 'Add an experience' })
  createExperience(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateExperienceDto,
  ) {
    return this.candidateService.createExperience(user.userId, dto);
  }

  @Put('experiences/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'CandidateExperience'))
  @ApiOperation({ summary: 'Update an experience' })
  updateExperience(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExperienceDto,
  ) {
    return this.candidateService.updateExperience(user, id, dto);
  }

  @Delete('experiences/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'CandidateExperience'))
  @ApiOperation({ summary: 'Delete an experience' })
  deleteExperience(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.deleteExperience(user, id);
  }

  // ==================== Educations ====================

  @Get('educations')
  @ApiOperation({ summary: 'List candidate educations' })
  getEducations(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getEducations(user.userId);
  }

  @Post('educations')
  @ApiOperation({ summary: 'Add an education' })
  createEducation(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateEducationDto,
  ) {
    return this.candidateService.createEducation(user.userId, dto);
  }

  @Put('educations/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'CandidateEducation'))
  @ApiOperation({ summary: 'Update an education' })
  updateEducation(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEducationDto,
  ) {
    return this.candidateService.updateEducation(user, id, dto);
  }

  @Delete('educations/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'CandidateEducation'))
  @ApiOperation({ summary: 'Delete an education' })
  deleteEducation(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.deleteEducation(user, id);
  }

  // ==================== Certificates ====================

  @Get('certificates')
  @ApiOperation({ summary: 'List candidate certificates' })
  getCertificates(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getCertificates(user.userId);
  }

  @Post('certificates')
  @ApiOperation({ summary: 'Add a certificate' })
  createCertificate(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateCertificateDto,
  ) {
    return this.candidateService.createCertificate(user.userId, dto);
  }

  @Put('certificates/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) =>
    ability.can(Action.Update, 'CandidateCertificate'),
  )
  @ApiOperation({ summary: 'Update a certificate' })
  updateCertificate(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCertificateDto,
  ) {
    return this.candidateService.updateCertificate(user, id, dto);
  }

  @Delete('certificates/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) =>
    ability.can(Action.Delete, 'CandidateCertificate'),
  )
  @ApiOperation({ summary: 'Delete a certificate' })
  deleteCertificate(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.deleteCertificate(user, id);
  }

  // ==================== Projects ====================

  @Get('projects')
  @ApiOperation({ summary: 'List candidate projects' })
  getProjects(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getProjects(user.userId);
  }

  @Post('projects')
  @ApiOperation({ summary: 'Add a personal project' })
  createProject(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateProjectDto,
  ) {
    return this.candidateService.createProject(user.userId, dto);
  }

  @Put('projects/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'CandidateProject'))
  @ApiOperation({ summary: 'Update a personal project' })
  updateProject(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.candidateService.updateProject(user, id, dto);
  }

  @Delete('projects/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'CandidateProject'))
  @ApiOperation({ summary: 'Delete a personal project' })
  deleteProject(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.deleteProject(user, id);
  }

  // ==================== CV Files ====================

  @Post('cvs')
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
  @ApiOperation({ summary: 'Upload CV file (.pdf or .docx, max 10MB)' })
  // Cấu hình Multer lưu đĩa vào uploads/cv/, đặt tên randomUUID + extension gốc và giới hạn 10MB
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          mkdirSync(CV_UPLOAD_DIR, { recursive: true });
          cb(null, CV_UPLOAD_DIR);
        },
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase();
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
      limits: { fileSize: MAX_CV_SIZE_BYTES },
      fileFilter: (_req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        if (!ALLOWED_CV_EXTENSIONS.includes(ext)) {
          return cb(
            new BadRequestException('Only .pdf and .docx files are allowed'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  uploadCv(
    @CurrentUser() user: CurrentUserPayload,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.candidateService.uploadCv(user.userId, file);
  }

  @Get('cvs')
  @ApiOperation({ summary: 'List candidate CV files' })
  getCvs(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getCvs(user.userId);
  }

  @Put('cvs/:id/default')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Update, 'CvFile'))
  @ApiOperation({ summary: 'Set default CV file' })
  setDefaultCv(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.setDefaultCv(user, id);
  }

  @Delete('cvs/:id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Delete, 'CvFile'))
  @ApiOperation({ summary: 'Delete a CV file' })
  deleteCv(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.candidateService.deleteCv(user, id);
  }

  @Get('cvs/:id/download')
  @Roles(Role.CANDIDATE, Role.ADMIN)
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can(Action.Read, 'CvFile'))
  @ApiOperation({ summary: 'Download a CV file' })
  async downloadCv(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { cv, stream } = await this.candidateService.downloadCv(user, id);
    const ext = extname(cv.fileName).toLowerCase();
    const contentType =
      ext === '.pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    // Dùng cả filename ASCII fallback và filename* UTF-8 theo RFC 5987 để trình duyệt tải đúng tên tiếng Việt
    const asciiFallback = `cv${ext || '.pdf'}`;
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(cv.fileName)}`,
    });

    return new StreamableFile(stream);
  }

  // ==================== AI History ====================

  @Get('ai-history')
  @ApiOperation({ summary: 'Get CV AI analysis history' })
  getAiHistory(@CurrentUser() user: CurrentUserPayload) {
    return this.candidateService.getAiHistory(user.userId);
  }
}
