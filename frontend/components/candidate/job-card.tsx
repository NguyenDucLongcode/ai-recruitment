'use client';

import {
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
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import {
  getApplyActionState,
  type MyApplicationMapItem,
} from '@/lib/hooks/use-application';
import type { Job } from '@/lib/types/job';
import { formatDate, formatSalary } from '@/lib/utils/format';

const EMPLOYMENT_KEYS = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'REMOTE',
  'CONTRACT',
] as const;

/**
 * Card hiển thị 1 tin tuyển dụng trên danh sách /candidate/jobs:
 * - Bấm vào phần thông tin card -> điều hướng sang /candidate/jobs/[id].
 * - Vùng hành động dưới footer dùng `getApplyActionState(application)` để hiển thị:
 *   + CAN_APPLY: nút "Ứng tuyển" (mở ApplyDialog ngay trên danh sách, chặn nổi bọt click card).
 *   + APPLIED: badge trạng thái + nút disabled "Đã ứng tuyển" + link "Xem hồ sơ".
 *   + CAN_REAPPLY: nút "Ứng tuyển lại" (mở ApplyDialog).
 */
export function JobCard({
  job,
  application,
  onOpenApply,
}: {
  job: Job;
  application?: MyApplicationMapItem | null;
  onOpenApply: (job: Job) => void;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('job');
  const tCommon = useTranslations('common');
  const tStatus = useTranslations('status.application');

  const empKey = EMPLOYMENT_KEYS.includes(
    job.employmentType as (typeof EMPLOYMENT_KEYS)[number],
  )
    ? (job.employmentType as (typeof EMPLOYMENT_KEYS)[number])
    : null;

  const actionState = getApplyActionState(application);
  const detailHref = `${ROUTES.CANDIDATE.JOBS}/${job.id}`;

  return (
    <Card
      onClick={() => router.push(detailHref)}
      className="group flex h-full cursor-pointer flex-col justify-between transition-shadow hover:shadow-md"
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex min-w-0 items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{job.company?.name ?? '—'}</span>
          </div>
          {actionState.state === 'APPLIED' && (
            <Badge
              variant="outline"
              className={APPLICATION_STATUS_META[actionState.status].className}
            >
              {tStatus(APPLICATION_STATUS_META[actionState.status].labelKey)}
            </Badge>
          )}
        </div>
        <CardTitle className="line-clamp-2 text-lg group-hover:text-primary">
          {job.title}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1">
            <Briefcase className="h-3.5 w-3.5" />
            {empKey
              ? t(`employmentTypes.${empKey}`)
              : (job.employmentType ?? t('employmentTypes.FULL_TIME'))}
          </span>
        </div>

        <p className="text-sm font-semibold text-primary">
          {formatSalary(job.salaryMin, job.salaryMax, locale)}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {(job.skills ?? []).slice(0, 4).map((skill) => (
            <Badge key={skill.id} variant="secondary" className="text-[11px]">
              {skill.name}
            </Badge>
          ))}
        </div>

        <div className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          <span>
            {t('deadline')}:{' '}
            {job.deadline
              ? formatDate(job.deadline, locale)
              : tCommon('unlimited')}
          </span>
        </div>
      </CardContent>

      <CardFooter
        onClick={(e) => e.stopPropagation()}
        className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"
      >
        {actionState.state === 'CAN_APPLY' && (
          <Button
            size="sm"
            className="w-full gap-1.5"
            onClick={(e) => {
              e.stopPropagation();
              onOpenApply(job);
            }}
          >
            <Send className="h-3.5 w-3.5" />
            {t('applyBtn')}
          </Button>
        )}

        {actionState.state === 'CAN_REAPPLY' && (
          <Button
            size="sm"
            variant="outline"
            className="w-full gap-1.5"
            onClick={(e) => {
              e.stopPropagation();
              onOpenApply(job);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('reapplyNow')}
          </Button>
        )}

        {actionState.state === 'APPLIED' && (
          <>
            <Button
              size="sm"
              variant="secondary"
              disabled
              className="gap-1.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('appliedStatusBtn')}
            </Button>
            <Link
              href={`${ROUTES.CANDIDATE.APPLICATIONS}/${actionState.applicationId}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>{t('viewApplication')}</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
