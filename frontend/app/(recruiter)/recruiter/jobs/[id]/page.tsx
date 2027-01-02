'use client';

import {
  Archive,
  ArrowLeft,
  Loader2,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ROUTES } from '@/lib/constants/routes';
import {
  useArchiveJob,
  useMyJobDetail,
  useSubmitJob,
  useUpdateJob,
} from '@/lib/hooks/use-job';

const EMPLOYMENT_KEYS = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'REMOTE',
  'CONTRACT',
] as const;

/**
 * Trang chi tiết & chỉnh sửa tin tuyển dụng của Recruiter (/recruiter/jobs/[id]):
 * - DRAFT / REJECTED: cho phép Sửa và Gửi duyệt (submit).
 * - APPROVED: cho phép Sửa (tự chuyển về DRAFT để duyệt lại), Lưu trữ và xem ứng viên.
 * - PENDING / ARCHIVED / EXPIRED: chế độ xem.
 */
export default function RecruiterJobDetailPage() {
  const params = useParams<{ id: string }>();
  const jobId = params.id;

  const t = useTranslations('recruiter');
  const tJob = useTranslations('job');
  const tStatus = useTranslations('status.job');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  // Dùng lazy initializer để Date.now() chỉ chạy 1 lần lúc mount, đảm bảo hàm render thuần (react-hooks/purity)
  const [tomorrow] = useState(() =>
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

  const { data: job, isLoading } = useMyJobDetail(jobId);
  const updateJob = useUpdateJob();
  const submitJob = useSubmitJob();
  const archiveJob = useArchiveJob();

  // Lưu các thay đổi cục bộ của user; fallback về dữ liệu `job` từ server để tránh setState đồng bộ trong useEffect
  const [draft, setDraft] = useState<{
    title?: string;
    location?: string;
    employmentType?: string;
    salaryMin?: string;
    salaryMax?: string;
    experienceRequired?: string;
    deadline?: string;
    description?: string;
    skills?: Array<{ name: string; isRequired: boolean }>;
  }>({});

  const title = draft.title ?? job?.title ?? '';
  const location = draft.location ?? job?.location ?? '';
  const employmentType =
    draft.employmentType ?? job?.employmentType ?? 'FULL_TIME';
  const salaryMin =
    draft.salaryMin ?? (job?.salaryMin != null ? String(job.salaryMin) : '');
  const salaryMax =
    draft.salaryMax ?? (job?.salaryMax != null ? String(job.salaryMax) : '');
  const experienceRequired =
    draft.experienceRequired ??
    (job?.experienceRequired != null ? String(job.experienceRequired) : '');
  const deadline =
    draft.deadline ?? (job?.deadline ? job.deadline.slice(0, 10) : '');
  const description = draft.description ?? job?.description ?? '';
  const skills =
    draft.skills ??
    (job?.skills ?? []).map((s) => ({
      name: s.name,
      isRequired: s.isRequired,
    }));

  const setTitle = (v: string) => setDraft((p) => ({ ...p, title: v }));
  const setLocation = (v: string) => setDraft((p) => ({ ...p, location: v }));
  const setEmploymentType = (v: string) =>
    setDraft((p) => ({ ...p, employmentType: v }));
  const setSalaryMin = (v: string) => setDraft((p) => ({ ...p, salaryMin: v }));
  const setSalaryMax = (v: string) => setDraft((p) => ({ ...p, salaryMax: v }));
  const setExperienceRequired = (v: string) =>
    setDraft((p) => ({ ...p, experienceRequired: v }));
  const setDeadline = (v: string) => setDraft((p) => ({ ...p, deadline: v }));
  const setDescription = (v: string) =>
    setDraft((p) => ({ ...p, description: v }));
  const setSkills = (
    updater:
      | Array<{ name: string; isRequired: boolean }>
      | ((
          prev: Array<{ name: string; isRequired: boolean }>,
        ) => Array<{ name: string; isRequired: boolean }>),
  ) =>
    setDraft((p) => {
      const current =
        p.skills ??
        (job?.skills ?? []).map((s) => ({
          name: s.name,
          isRequired: s.isRequired,
        }));
      return {
        ...p,
        skills: typeof updater === 'function' ? updater(current) : updater,
      };
    });

  const [deadlineError, setDeadlineError] = useState<string | null>(null);

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  if (!job) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        {tJob('notFound')}
      </Card>
    );
  }

  const canEdit =
    job.status === 'DRAFT' ||
    job.status === 'REJECTED' ||
    job.status === 'APPROVED';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (deadline && new Date(deadline) <= new Date()) {
      setDeadlineError(tVal('deadlineMustBeFuture'));
      return;
    }
    setDeadlineError(null);
    const validSkills = skills
      .filter((s) => s.name.trim())
      .map((s) => ({ name: s.name.trim(), isRequired: s.isRequired }));

    updateJob.mutate({
      id: job.id,
      payload: {
        title: title.trim(),
        location: location.trim(),
        employmentType,
        salaryMin: salaryMin ? Number(salaryMin) : undefined,
        salaryMax: salaryMax ? Number(salaryMax) : undefined,
        experienceRequired: experienceRequired
          ? Number(experienceRequired)
          : undefined,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        description: description.trim(),
        skills: validSkills,
      },
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={ROUTES.RECRUITER.JOBS}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tCommon('back')}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{tStatus(job.status)}</Badge>

          {(job.status === 'DRAFT' || job.status === 'REJECTED') && (
            <Button
              size="sm"
              variant="secondary"
              disabled={submitJob.isPending}
              onClick={() => submitJob.mutate(job.id)}
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {t('submitForApproval')}
            </Button>
          )}

          {job.status !== 'ARCHIVED' && (
            <Button
              size="sm"
              variant="outline"
              disabled={archiveJob.isPending}
              onClick={() => archiveJob.mutate(job.id)}
            >
              <Archive className="mr-1.5 h-3.5 w-3.5" />
              {t('archiveJob')}
            </Button>
          )}

          <Link
            href={`${ROUTES.RECRUITER.JOBS}/${job.id}/applications`}
            className={buttonVariants({ size: 'sm', className: 'gap-1.5' })}
          >
            <Users className="h-3.5 w-3.5" />
            {t('viewApplications')}
          </Link>
        </div>
      </div>

      {job.status === 'APPROVED' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          {t('editApprovedWarning')}
        </div>
      )}

      {job.status === 'REJECTED' && job.rejectReason && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
          {t('rejectedReason', { reason: job.rejectReason })}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{job.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t('jobTitleLabel')}</Label>
              <Input
                required
                disabled={!canEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('jobLocationLabel')}</Label>
                <Input
                  required
                  disabled={!canEdit}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('jobTypeLabel')}</Label>
                <select
                  disabled={!canEdit}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                >
                  {EMPLOYMENT_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {tJob(`employmentTypes.${key}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t('jobSalaryMin')}</Label>
                <Input
                  type="number"
                  disabled={!canEdit}
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('jobSalaryMax')}</Label>
                <Input
                  type="number"
                  disabled={!canEdit}
                  value={salaryMax}
                  onChange={(e) => setSalaryMax(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('jobExpLabel')}</Label>
                <Input
                  type="number"
                  disabled={!canEdit}
                  value={experienceRequired}
                  onChange={(e) => setExperienceRequired(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t('jobDeadlineLabel')}</Label>
              <Input
                type="date"
                min={tomorrow}
                disabled={!canEdit}
                value={deadline}
                onChange={(e) => {
                  setDeadline(e.target.value);
                  if (deadlineError) setDeadlineError(null);
                }}
              />
              {deadlineError && (
                <p className="text-xs text-destructive">{deadlineError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>{t('jobDescLabel')}</Label>
              <Textarea
                required
                disabled={!canEdit}
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>{t('jobSkillsLabel')}</Label>
                {canEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSkills((prev) => [
                        ...prev,
                        { name: '', isRequired: true },
                      ])
                    }
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    {t('addSkillRow')}
                  </Button>
                )}
              </div>

              <div className="space-y-2">
                {skills.map((skill, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      disabled={!canEdit}
                      value={skill.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSkills((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: val } : item,
                          ),
                        );
                      }}
                    />
                    <label className="flex shrink-0 items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={skill.isRequired}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSkills((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, isRequired: checked }
                                : item,
                            ),
                          );
                        }}
                      />
                      <span>{t('requiredSkill')}</span>
                    </label>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() =>
                          setSkills((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {canEdit && (
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={updateJob.isPending}>
                  {updateJob.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {tCommon('save')}
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
