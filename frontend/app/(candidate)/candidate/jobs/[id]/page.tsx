'use client';

import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApplyDialog } from '@/components/candidate/apply-dialog';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import {
  getApplyActionState,
  useMyApplicationForJob,
} from '@/lib/hooks/use-application';
import { useJobDetail } from '@/lib/hooks/use-job';
import { formatDate, formatSalary } from '@/lib/utils/format';

const EMPLOYMENT_KEYS = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'REMOTE',
  'CONTRACT',
] as const;

/**
 * Trang chi tiết tin tuyển dụng cho Candidate:
 * - Đọc trạng thái ứng tuyển từ `useMyApplicationForJob(jobId)` (lấy từ map dùng chung).
 * - Dùng `getApplyActionState()` để render đồng bộ:
 *   + CAN_APPLY: nút "Ứng tuyển ngay" -> mở ApplyDialog.
 *   + APPLIED: badge trạng thái + nút disabled "Đã ứng tuyển" + link "Xem hồ sơ ứng tuyển".
 *   + CAN_REAPPLY: nút "Ứng tuyển lại" -> mở ApplyDialog.
 */
export default function CandidateJobDetailPage() {
  const locale = useLocale();
  const t = useTranslations('job');
  const tCommon = useTranslations('common');
  const tStatus = useTranslations('status.application');

  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const preselectedCvId = searchParams.get('cvId') ?? '';

  const jobId = params.id;
  const { data: job, isLoading, isError } = useJobDetail(jobId);
  const myApp = useMyApplicationForJob(jobId);
  const [applyOpen, setApplyOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !job) {
    return (
      <Card className="p-8 text-center">
        <p className="font-semibold">{t('notFound')}</p>
        <Link
          href={ROUTES.CANDIDATE.JOBS}
          className={buttonVariants({ variant: 'outline', className: 'mt-4' })}
        >
          {t('backToList')}
        </Link>
      </Card>
    );
  }

  const empKey = EMPLOYMENT_KEYS.includes(
    job.employmentType as (typeof EMPLOYMENT_KEYS)[number],
  )
    ? (job.employmentType as (typeof EMPLOYMENT_KEYS)[number])
    : null;

  const actionState = getApplyActionState(myApp);

  return (
    <div className="space-y-6">
      <Link
        href={ROUTES.CANDIDATE.JOBS}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4" />
              <span>{job.company?.name}</span>
            </div>
            <CardTitle className="text-2xl">{job.title}</CardTitle>
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {job.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-4 w-4" />
                {empKey
                  ? t(`employmentTypes.${empKey}`)
                  : (job.employmentType ?? t('employmentTypes.FULL_TIME'))}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {t('deadline')}:{' '}
                {job.deadline
                  ? formatDate(job.deadline, locale)
                  : tCommon('unlimited')}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="text-lg font-bold text-primary">
              {formatSalary(job.salaryMin, job.salaryMax, locale)}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {actionState.state === 'APPLIED' && (
                <>
                  <Badge
                    variant="outline"
                    className={
                      APPLICATION_STATUS_META[actionState.status].className
                    }
                  >
                    {tStatus(
                      APPLICATION_STATUS_META[actionState.status].labelKey,
                    )}
                  </Badge>
                  <Button disabled variant="secondary">
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    {t('appliedStatusBtn')}
                  </Button>
                  <Link
                    href={`${ROUTES.CANDIDATE.APPLICATIONS}/${actionState.applicationId}`}
                    className={buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                      className: 'gap-1.5',
                    })}
                  >
                    <span>{t('viewApplicationDetail')}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}

              {actionState.state === 'CAN_REAPPLY' && (
                <>
                  <Badge
                    variant="outline"
                    className={APPLICATION_STATUS_META.WITHDRAWN.className}
                  >
                    {tStatus(APPLICATION_STATUS_META.WITHDRAWN.labelKey)}
                  </Badge>
                  <Button onClick={() => setApplyOpen(true)}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    {t('reapplyNow')}
                  </Button>
                </>
              )}

              {actionState.state === 'CAN_APPLY' && (
                <Button onClick={() => setApplyOpen(true)}>
                  <Send className="mr-2 h-4 w-4" />
                  {t('applyNow')}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 border-t border-border pt-6">
          <div>
            <h3 className="mb-2 font-semibold">{t('skillsTitle')}</h3>
            <div className="flex flex-wrap gap-2">
              {(job.skills ?? []).map((skill) => (
                <Badge
                  key={skill.id}
                  variant={skill.isRequired ? 'default' : 'secondary'}
                >
                  {skill.name}
                  {skill.isRequired ? ` (${t('requiredTag')})` : ''}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-semibold">{t('descriptionTitle')}</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {job.description}
            </p>
          </div>

          {job.experienceRequired !== null && (
            <p className="text-sm text-muted-foreground">
              {t('experience')}:{' '}
              <span className="font-medium text-foreground">
                {job.experienceRequired > 0
                  ? t('expYears', { years: job.experienceRequired })
                  : t('noExpRequired')}
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      <ApplyDialog
        job={{ id: job.id, title: job.title, companyName: job.company?.name }}
        open={applyOpen}
        onOpenChange={setApplyOpen}
        defaultCvId={preselectedCvId || undefined}
      />
    </div>
  );
}
