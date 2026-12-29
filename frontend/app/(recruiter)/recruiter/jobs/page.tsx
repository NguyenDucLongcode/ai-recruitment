'use client';

import {
  Briefcase,
  Calendar,
  MapPin,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ROUTES } from '@/lib/constants/routes';
import { useMyJobs, useSubmitJob } from '@/lib/hooks/use-job';
import type { JobStatus } from '@/lib/types/job';
import { formatDate, formatSalary } from '@/lib/utils/format';

const JOB_STATUS_CLASS: Record<JobStatus, string> = {
  DRAFT:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  PENDING:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  APPROVED:
    'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  REJECTED:
    'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  ARCHIVED:
    'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  EXPIRED:
    'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
};

const ALL_STATUSES: JobStatus[] = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'ARCHIVED',
  'EXPIRED',
];

/**
 * Trang quản lý tin tuyển dụng của công ty (/recruiter/jobs):
 * - Lọc theo trạng thái (DRAFT, PENDING, APPROVED, REJECTED, ARCHIVED, EXPIRED).
 * - Gửi duyệt nhanh cho tin DRAFT và điều hướng xem ứng viên / chỉnh sửa.
 */
export default function RecruiterJobsPage() {
  const locale = useLocale();
  const t = useTranslations('recruiter');
  const tStatus = useTranslations('status.job');
  const tJob = useTranslations('job');
  const tCommon = useTranslations('common');

  const [statusFilter, setStatusFilter] = useState<JobStatus | ''>('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useMyJobs({
    status: statusFilter,
    page,
    limit: 10,
  });
  const submitJob = useSubmitJob();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('jobsPageTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('jobsPageSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as JobStatus | '');
              setPage(1);
            }}
          >
            <option value="">{t('allStatuses')}</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {tStatus(st)}
              </option>
            ))}
          </select>

          <Link
            href={`${ROUTES.RECRUITER.JOBS}/new`}
            className={buttonVariants({ size: 'sm', className: 'gap-1.5' })}
          >
            <Plus className="h-4 w-4" />
            {t('createJobBtn')}
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t('noJobs')}
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((job) => (
            <Card key={job.id}>
              <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`${ROUTES.RECRUITER.JOBS}/${job.id}`}
                      className="text-base font-semibold hover:text-primary"
                    >
                      {job.title}
                    </Link>
                    <Badge
                      variant="outline"
                      className={JOB_STATUS_CLASS[job.status]}
                    >
                      {tStatus(job.status)}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5" />
                      {formatSalary(job.salaryMin, job.salaryMax, locale)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {tJob('deadline')}:{' '}
                      {job.deadline
                        ? formatDate(job.deadline, locale)
                        : tCommon('unlimited')}
                    </span>
                  </div>

                  {job.status === 'REJECTED' && job.rejectReason && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">
                      {t('rejectedReason', { reason: job.rejectReason })}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {job.status === 'DRAFT' && (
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

                  <Link
                    href={`${ROUTES.RECRUITER.JOBS}/${job.id}/applications`}
                    className={buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                      className: 'gap-1.5',
                    })}
                  >
                    <Users className="h-3.5 w-3.5" />
                    {t('viewApplications')}
                  </Link>

                  <Link
                    href={`${ROUTES.RECRUITER.JOBS}/${job.id}`}
                    className={buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                    })}
                  >
                    {tCommon('edit')}
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}

          {data.meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {tCommon('prevPage')}
              </Button>
              <span className="text-sm text-muted-foreground">
                {tCommon('pageOf', {
                  page: data.meta.page,
                  total: data.meta.totalPages,
                })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {tCommon('nextPage')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
