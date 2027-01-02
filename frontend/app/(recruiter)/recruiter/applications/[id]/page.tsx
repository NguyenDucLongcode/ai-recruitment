'use client';

import {
  ArrowLeft,
  Award,
  Briefcase,
  Calendar,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GraduationCap,
  Loader2,
  Mail,
  MessageSquarePlus,
  Pencil,
  Phone,
  RefreshCw,
  Sparkles,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { AiAnalysisResultView } from '@/components/candidate/ai-analysis-result';
import {
  InterviewLocation,
  renderTextWithLinks,
} from '@/components/shared/rich-text-links';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import {
  useAnalyzeCv,
  useCvAnalysisCache,
  useEvaluateCv,
} from '@/lib/hooks/use-ai';
import {
  useCreateApplicationInterview,
  useCreateApplicationNote,
  useDeleteApplicationInterview,
  useRecruiterApplicationDetail,
  useUpdateApplicationInterview,
  useUpdateApplicationStatus,
} from '@/lib/hooks/use-application';
import type {
  ApplicationInterview,
  ApplicationStatus,
} from '@/lib/types/application';
import type { SkillLevel } from '@/lib/types/candidate';
import { formatDate, formatDateTime } from '@/lib/utils/format';

const RECRUITER_ALLOWED_STATUSES: ApplicationStatus[] = [
  'REVIEWING',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'HIRED',
  'REJECTED',
];

const SKILL_LEVELS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
];

/**
 * Trang chi tiết hồ sơ ứng viên cho Recruiter (/recruiter/applications/[id]):
 * - Thông tin liên hệ nổi bật (email/phone click được + copy) và nút tải CV snapshot (UTF-8).
 * - Hồ sơ chi tiết ứng viên (skills, experiences, educations, certificates, projects).
 * - Phân tích & Đánh giá CV bằng AI: tự động đọc cache từ GET /api/ai/cv/:cvId/analysis;
 *   cho phép Recruiter chạy Phân tích / Đánh giá lại bằng tiếng Việt.
 * - Đổi trạng thái đơn, ghi chú nội bộ, lên lịch phỏng vấn và lịch sử trạng thái.
 */
export default function RecruiterApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const appId = params.id;
  const locale = useLocale();

  const t = useTranslations('recruiter');
  const tApp = useTranslations('application');
  const tProfile = useTranslations('profile');
  const tAi = useTranslations('ai');
  const tStatus = useTranslations('status.application');
  const tVal = useTranslations('validation');
  const tCommon = useTranslations('common');

  const { data: app, isLoading, isError } = useRecruiterApplicationDetail(appId);
  const { data: aiCache, isLoading: loadingAiCache } = useCvAnalysisCache(
    app?.cvId,
  );
  const analyzeMutation = useAnalyzeCv();
  const evaluateMutation = useEvaluateCv();

  const updateStatus = useUpdateApplicationStatus();
  const createNote = useCreateApplicationNote();
  const createInterview = useCreateApplicationInterview();
  const updateInterview = useUpdateApplicationInterview();
  const deleteInterview = useDeleteApplicationInterview();

  // Lưu trạng thái user chọn tay; nếu chưa chọn thì lấy theo app.status từ server
  const [manualNextStatus, setManualNextStatus] =
    useState<ApplicationStatus | null>(null);
  const nextStatus: ApplicationStatus =
    manualNextStatus ??
    (app && RECRUITER_ALLOWED_STATUSES.includes(app.status)
      ? app.status
      : 'REVIEWING');
  const setNextStatus = setManualNextStatus;
  const [statusNote, setStatusNote] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [interviewLocation, setInterviewLocation] = useState('');
  const [interviewNote, setInterviewNote] = useState('');
  const [interviewTimeError, setInterviewTimeError] = useState<string | null>(
    null,
  );
  const [editingInterview, setEditingInterview] =
    useState<ApplicationInterview | null>(null);
  const [editScheduledAt, setEditScheduledAt] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editTimeError, setEditTimeError] = useState<string | null>(null);
  const [deleteInterviewId, setDeleteInterviewId] = useState<string | null>(
    null,
  );
  const [downloadingCv, setDownloadingCv] = useState(false);

  const toDatetimeLocal = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const offsetMs = d.getTimezoneOffset() * 60_000;
    return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
  };

  const nowDatetimeLocal = toDatetimeLocal(new Date().toISOString());

  const openEditInterview = (iv: ApplicationInterview) => {
    setEditingInterview(iv);
    setEditScheduledAt(toDatetimeLocal(iv.scheduledAt));
    setEditLocation(iv.location ?? '');
    setEditNote(iv.note ?? '');
    setEditTimeError(null);
  };

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t('copyContactSuccess', { value }));
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  /**
   * Tải CV qua `apiClient` (blob) để interceptor tự gắn `Authorization: Bearer <accessToken>`
   * từ RAM và giữ nguyên tên file UTF-8 của `app.cvFile.fileName`.
   */
  const handleDownloadCv = async () => {
    if (!app?.cvFile) return;
    setDownloadingCv(true);
    try {
      const res = await apiClient.get<Blob>(
        `/applications/${app.id}/cv/download`,
        { responseType: 'blob' },
      );
      const blobUrl = URL.createObjectURL(res.data);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = app.cvFile.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloadingCv(false);
    }
  };

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  if (isError || !app) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        {tApp('notFound')}
      </Card>
    );
  }

  const meta = APPLICATION_STATUS_META[app.status];
  const profile = app.candidate?.candidateProfile;
  const candidateName =
    profile?.fullName || app.candidate?.email || app.candidateId;
  const candidateEmail = app.candidate?.email ?? '';
  const candidatePhone = profile?.phone ?? '';

  const skills = app.candidate?.candidateSkills ?? [];
  const experiences = app.candidate?.candidateExperiences ?? [];
  const educations = app.candidate?.candidateEducations ?? [];
  const certificates = app.candidate?.candidateCertificates ?? [];
  const projects = app.candidate?.candidateProjects ?? [];

  const activeAnalyze = analyzeMutation.data ?? aiCache?.analyze ?? null;
  const activeEvaluate = evaluateMutation.data ?? aiCache?.evaluate ?? null;
  const isAiBusy = analyzeMutation.isPending || evaluateMutation.isPending;

  return (
    <div className="space-y-6">
      <Link
        href={`${ROUTES.RECRUITER.JOBS}/${app.jobId}/applications`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tCommon('back')}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('appDetailTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {app.job?.title} —{' '}
            {tApp('submittedAt', {
              date: formatDateTime(app.createdAt, locale),
            })}
          </p>
        </div>
        <Badge variant="outline" className={meta.className}>
          {tStatus(meta.labelKey)}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Cột trái: Thông tin ứng viên nổi bật, Hồ sơ chi tiết, AI CV, Đổi trạng thái, Ghi chú */}
        <div className="space-y-6 lg:col-span-2">
          {/* 1. Thông tin liên hệ & CV tải về */}
          <Card className="border-primary/20 shadow-xs">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5 text-primary" />
                  <span>{candidateName}</span>
                </CardTitle>
                {profile?.title && (
                  <p className="text-sm font-medium text-primary">
                    {profile.title}
                  </p>
                )}
              </div>

              {app.cvFile && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleDownloadCv}
                  disabled={downloadingCv}
                  className="gap-1.5"
                >
                  {downloadingCv ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>{t('downloadCvBtn')}</span>
                </Button>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Khối liên hệ làm nổi bật, màu chữ chính foreground, click được */}
              <div className="grid gap-3 rounded-xl border border-border bg-accent/40 p-4 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Mail className="h-4 w-4" />
                    </span>
                    <a
                      href={`mailto:${candidateEmail}`}
                      className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {candidateEmail}
                    </a>
                  </div>
                  {candidateEmail && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleCopy(candidateEmail)}
                      aria-label="Copy email"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Phone className="h-4 w-4" />
                    </span>
                    {candidatePhone ? (
                      <a
                        href={`tel:${candidatePhone}`}
                        className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {candidatePhone}
                      </a>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {t('noPhone')}
                      </span>
                    )}
                  </div>
                  {candidatePhone && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleCopy(candidatePhone)}
                      aria-label="Copy phone"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {app.cvFile && (
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="font-medium">{app.cvFile.fileName}</span>
                </div>
              )}

              {profile?.summary && (
                <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-foreground">
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">
                    {tProfile('summary')}
                  </p>
                  <p className="whitespace-pre-line">{profile.summary}</p>
                </div>
              )}

              {app.coverLetter && (
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <p className="mb-1 text-xs font-semibold">
                    {tApp('coverLetter')}
                  </p>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {app.coverLetter}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2. Hồ sơ chi tiết của ứng viên */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('candidateProfileTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="skills" className="space-y-4">
                <TabsList className="flex h-auto flex-wrap gap-1">
                  <TabsTrigger value="skills" className="gap-1.5">
                    <Wrench className="h-3.5 w-3.5" />
                    {tProfile('tabSkills')} ({skills.length})
                  </TabsTrigger>
                  <TabsTrigger value="experiences" className="gap-1.5">
                    <Briefcase className="h-3.5 w-3.5" />
                    {tProfile('tabExperiences')} ({experiences.length})
                  </TabsTrigger>
                  <TabsTrigger value="educations" className="gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5" />
                    {tProfile('tabEducations')} ({educations.length})
                  </TabsTrigger>
                  <TabsTrigger value="certificates" className="gap-1.5">
                    <Award className="h-3.5 w-3.5" />
                    {tProfile('tabCertificates')} ({certificates.length})
                  </TabsTrigger>
                  <TabsTrigger value="projects" className="gap-1.5">
                    <FolderGit2 className="h-3.5 w-3.5" />
                    {tProfile('tabProjects')} ({projects.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="skills">
                  {skills.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('emptyProfileSection')}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {skills.map((skill) => (
                        <Badge
                          key={skill.id}
                          variant="secondary"
                          className="gap-1.5 px-3 py-1 text-xs"
                        >
                          <span className="font-medium">{skill.name}</span>
                          {skill.level && (
                            <span className="text-muted-foreground">
                              •{' '}
                              {SKILL_LEVELS.includes(skill.level as SkillLevel)
                                ? tVal(`skillLevel.${skill.level as SkillLevel}`)
                                : skill.level}
                            </span>
                          )}
                        </Badge>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="experiences" className="space-y-3">
                  {experiences.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('emptyProfileSection')}
                    </p>
                  ) : (
                    experiences.map((exp) => (
                      <div
                        key={exp.id}
                        className="rounded-lg border border-border p-3 text-sm"
                      >
                        <p className="font-semibold">{exp.position}</p>
                        <p className="text-primary">{exp.companyName}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(exp.startDate, locale)} →{' '}
                          {exp.endDate
                            ? formatDate(exp.endDate, locale)
                            : tCommon('present')}
                        </p>
                        {exp.description && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {exp.description}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="educations" className="space-y-3">
                  {educations.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('emptyProfileSection')}
                    </p>
                  ) : (
                    educations.map((edu) => (
                      <div
                        key={edu.id}
                        className="rounded-lg border border-border p-3 text-sm"
                      >
                        <p className="font-semibold">{edu.school}</p>
                        <p className="text-primary">
                          {edu.degree}
                          {edu.major ? ` — ${edu.major}` : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(edu.startDate, locale)} →{' '}
                          {edu.endDate
                            ? formatDate(edu.endDate, locale)
                            : tCommon('present')}
                        </p>
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="certificates" className="space-y-3">
                  {certificates.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('emptyProfileSection')}
                    </p>
                  ) : (
                    certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="rounded-lg border border-border p-3 text-sm"
                      >
                        <p className="font-semibold">{cert.name}</p>
                        {cert.issuer && (
                          <p className="text-primary">{cert.issuer}</p>
                        )}
                        {cert.issuedAt && (
                          <p className="text-xs text-muted-foreground">
                            {tProfile('issuedAtLabel', {
                              date: formatDate(cert.issuedAt, locale),
                            })}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="projects" className="space-y-3">
                  {projects.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('emptyProfileSection')}
                    </p>
                  ) : (
                    projects.map((proj) => {
                      const techs = (proj.technologies ?? '')
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      return (
                        <div
                          key={proj.id}
                          className="space-y-1.5 rounded-lg border border-border p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{proj.name}</p>
                            {proj.link && (
                              <a
                                href={proj.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                {tProfile('viewProject')}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          {proj.role && (
                            <p className="text-xs text-primary">{proj.role}</p>
                          )}
                          {(proj.startDate || proj.endDate) && (
                            <p className="text-xs text-muted-foreground">
                              {proj.startDate
                                ? formatDate(proj.startDate, locale)
                                : '—'}{' '}
                              →{' '}
                              {proj.endDate
                                ? formatDate(proj.endDate, locale)
                                : tCommon('present')}
                            </p>
                          )}
                          {proj.description && (
                            <p className="text-xs text-muted-foreground">
                              {proj.description}
                            </p>
                          )}
                          {techs.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {techs.map((tech, idx) => (
                                <Badge
                                  key={idx}
                                  variant="secondary"
                                  className="text-[11px]"
                                >
                                  {tech}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* 3. Phân tích & Đánh giá CV bằng AI (tận dụng cache) */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>{t('cvAiSectionTitle')}</span>
              </CardTitle>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={!app.cvId || isAiBusy}
                  onClick={() => analyzeMutation.mutate(app.cvId)}
                >
                  {analyzeMutation.isPending ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : activeAnalyze ? (
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {activeAnalyze ? tAi('reanalyzeBtn') : tAi('analyzeBtn')}
                </Button>

                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!app.cvId || isAiBusy}
                  onClick={() => evaluateMutation.mutate(app.cvId)}
                >
                  {evaluateMutation.isPending ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Award className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {activeEvaluate ? tAi('reEvaluateBtn') : tAi('evaluateBtn')}
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {(aiCache?.analyzedAt || aiCache?.evaluatedAt) && !isAiBusy && (
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  {aiCache.analyzedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {tAi('analyzedAt', {
                        date: formatDateTime(aiCache.analyzedAt, locale),
                      })}
                    </span>
                  )}
                  {aiCache.evaluatedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {tAi('evaluatedAt', {
                        date: formatDateTime(aiCache.evaluatedAt, locale),
                      })}
                    </span>
                  )}
                </div>
              )}

              {loadingAiCache && <Skeleton className="h-32 w-full rounded-xl" />}

              {isAiBusy && (
                <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>{tAi('analyzingBanner')}</span>
                </div>
              )}

              {!loadingAiCache && !isAiBusy && !activeAnalyze && !activeEvaluate && (
                <p className="text-sm text-muted-foreground">
                  {tAi('notAnalyzedYet')}
                </p>
              )}

              {(activeAnalyze || activeEvaluate) && (
                <AiAnalysisResultView
                  analyzeResult={activeAnalyze}
                  evaluateResult={activeEvaluate}
                />
              )}
            </CardContent>
          </Card>

          {/* 4. Đổi trạng thái */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('updateStatusTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateStatus.mutate(
                    {
                      id: app.id,
                      status: nextStatus,
                      note: statusNote.trim() || undefined,
                    },
                    { onSuccess: () => setStatusNote('') },
                  );
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as ApplicationStatus)
                    }
                  >
                    {RECRUITER_ALLOWED_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {tStatus(st)}
                      </option>
                    ))}
                  </select>

                  <Input
                    placeholder={t('statusNotePlaceholder')}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={updateStatus.isPending}>
                  {updateStatus.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('updateStatusBtn')}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* 5. Ghi chú nội bộ */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquarePlus className="h-4 w-4 text-primary" />
                <span>{t('internalNotesTitle')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!noteContent.trim()) return;
                  createNote.mutate(
                    { id: app.id, content: noteContent.trim() },
                    { onSuccess: () => setNoteContent('') },
                  );
                }}
                className="space-y-2"
              >
                <Textarea
                  rows={2}
                  placeholder={t('notePlaceholder')}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={createNote.isPending || !noteContent.trim()}
                >
                  {t('addNoteBtn')}
                </Button>
              </form>

              <div className="space-y-2">
                {(app.internalNotes ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t('noNotes')}
                  </p>
                ) : (
                  app.internalNotes?.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg border border-border p-3 text-sm"
                    >
                      <p>{n.content}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {n.recruiter?.email ?? 'Recruiter'} •{' '}
                        {formatDateTime(n.createdAt, locale)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cột phải: Phỏng vấn & Lịch sử trạng thái */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-primary" />
                <span>{t('scheduleInterviewTitle')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!scheduledAt) return;
                  if (new Date(scheduledAt) <= new Date()) {
                    setInterviewTimeError(tVal('interviewMustBeFuture'));
                    return;
                  }
                  setInterviewTimeError(null);
                  createInterview.mutate(
                    {
                      id: app.id,
                      scheduledAt: new Date(scheduledAt).toISOString(),
                      location: interviewLocation.trim() || undefined,
                      note: interviewNote.trim() || undefined,
                    },
                    {
                      onSuccess: () => {
                        setScheduledAt('');
                        setInterviewLocation('');
                        setInterviewNote('');
                      },
                    },
                  );
                }}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label className="text-xs">{t('interviewTimeLabel')}</Label>
                  <Input
                    required
                    type="datetime-local"
                    min={nowDatetimeLocal}
                    value={scheduledAt}
                    onChange={(e) => {
                      setScheduledAt(e.target.value);
                      if (interviewTimeError) setInterviewTimeError(null);
                    }}
                  />
                  {interviewTimeError && (
                    <p className="text-xs text-destructive">
                      {interviewTimeError}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    {t('interviewLocationLabel')}
                  </Label>
                  <Input
                    placeholder={t('interviewLocationPlaceholder')}
                    value={interviewLocation}
                    onChange={(e) => setInterviewLocation(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t('interviewNoteLabel')}</Label>
                  <Textarea
                    rows={2}
                    value={interviewNote}
                    onChange={(e) => setInterviewNote(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={createInterview.isPending}
                >
                  {t('scheduleInterviewBtn')}
                </Button>
              </form>

              <div className="space-y-2 border-t border-border pt-3">
                {(app.interviews ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {tApp('noInterviews')}
                  </p>
                ) : (
                  app.interviews?.map((iv) => (
                    <div
                      key={iv.id}
                      className="space-y-1.5 rounded-lg border border-border p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold">
                          {formatDateTime(iv.scheduledAt, locale)}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={tCommon('edit')}
                            onClick={() => openEditInterview(iv)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={tCommon('delete')}
                            className="text-destructive"
                            onClick={() => setDeleteInterviewId(iv.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <InterviewLocation location={iv.location} />
                      {iv.note && (
                        <p className="text-muted-foreground">
                          {renderTextWithLinks(
                            tApp('interviewNote', { note: iv.note }),
                          )}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {tApp('historyTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 border-l-2 border-border pl-4">
                {(app.statusHistories ?? []).map((h) => (
                  <div key={h.id} className="space-y-0.5">
                    <p className="text-sm font-medium">
                      {tStatus(APPLICATION_STATUS_META[h.newStatus].labelKey)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(h.changedAt, locale)}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog chỉnh sửa lịch phỏng vấn */}
      <Dialog
        open={Boolean(editingInterview)}
        onOpenChange={(open) => !open && setEditingInterview(null)}
      >
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>{t('editInterviewTitle')}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingInterview || !editScheduledAt) return;
              if (new Date(editScheduledAt) <= new Date()) {
                setEditTimeError(tVal('interviewMustBeFuture'));
                return;
              }
              setEditTimeError(null);
              updateInterview.mutate(
                {
                  applicationId: app.id,
                  interviewId: editingInterview.id,
                  scheduledAt: new Date(editScheduledAt).toISOString(),
                  location: editLocation.trim(),
                  note: editNote.trim(),
                },
                { onSuccess: () => setEditingInterview(null) },
              );
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>{t('interviewTimeLabel')}</Label>
              <Input
                required
                type="datetime-local"
                min={nowDatetimeLocal}
                value={editScheduledAt}
                onChange={(e) => {
                  setEditScheduledAt(e.target.value);
                  if (editTimeError) setEditTimeError(null);
                }}
              />
              {editTimeError && (
                <p className="text-xs text-destructive">{editTimeError}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t('interviewLocationLabel')}</Label>
              <Input
                placeholder={t('interviewLocationPlaceholder')}
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('interviewNoteLabel')}</Label>
              <Textarea
                rows={3}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingInterview(null)}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={updateInterview.isPending}>
                {updateInterview.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {tCommon('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog xác nhận xóa lịch phỏng vấn */}
      <Dialog
        open={Boolean(deleteInterviewId)}
        onOpenChange={(open) => !open && setDeleteInterviewId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteInterviewTitle')}</DialogTitle>
            <DialogDescription>{t('deleteInterviewDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteInterviewId(null)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteInterview.isPending}
              onClick={() => {
                if (!deleteInterviewId) return;
                deleteInterview.mutate(
                  { applicationId: app.id, interviewId: deleteInterviewId },
                  { onSuccess: () => setDeleteInterviewId(null) },
                );
              }}
            >
              {tCommon('delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
