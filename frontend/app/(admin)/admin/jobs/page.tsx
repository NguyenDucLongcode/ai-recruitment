'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  EyeOff,
  Search,
  XCircle,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import {
  useAdminJobs,
  useApproveJob,
  useHideJob,
  useRejectJob,
} from '@/lib/hooks/use-admin';
import type { AdminJobItem } from '@/lib/types/admin';
import type { JobStatus } from '@/lib/types/job';
import { formatDate, formatSalary } from '@/lib/utils/format';
import {
  createRejectReasonSchema,
  type RejectReasonFormValues,
} from '@/lib/validators/admin.schema';

const ALL_STATUSES: JobStatus[] = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'ARCHIVED',
  'EXPIRED',
];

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

/**
 * Trang Kiểm duyệt tin tuyển dụng (/admin/jobs):
 * - Lọc theo 6 trạng thái job, tìm kiếm theo tiêu đề (debounce 350ms), phân trang.
 * - Duyệt tin (PENDING -> APPROVED), Từ chối (PENDING -> REJECTED kèm lý do), Ẩn tin (APPROVED -> ARCHIVED).
 */
function AdminJobsContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations('admin');
  const tJob = useTranslations('job');
  const tStatus = useTranslations('status.job');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  // Đọc trực tiếp bộ lọc status và companyId từ URL query string (ví dụ /admin/jobs?status=PENDING)
  const rawStatus = searchParams.get('status');
  const statusFilter: JobStatus | '' =
    rawStatus && ALL_STATUSES.includes(rawStatus as JobStatus)
      ? (rawStatus as JobStatus)
      : '';
  const companyIdFilter = searchParams.get('companyId') ?? '';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(1);

  const updateQueryParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const [detailJob, setDetailJob] = useState<AdminJobItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminJobItem | null>(null);
  const [hideTarget, setHideTarget] = useState<AdminJobItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading } = useAdminJobs({
    status: statusFilter,
    companyId: companyIdFilter || undefined,
    keyword: debouncedKeyword,
    page,
    limit: 10,
  });

  const approveJob = useApproveJob();
  const rejectJob = useRejectJob();
  const hideJob = useHideJob();

  const rejectSchema = useMemo(
    () => createRejectReasonSchema((key) => tVal(key)),
    [tVal],
  );

  const rejectForm = useForm<RejectReasonFormValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
  });

  const openReject = (job: AdminJobItem) => {
    rejectForm.reset({ reason: '' });
    setRejectTarget(job);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('jobsPageTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('jobsPageSubtitle')}</p>
      </div>

      {/* Bộ lọc */}
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t('searchJobPlaceholder')}
              className="pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => {
              updateQueryParams({ status: e.target.value || undefined });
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
        </CardContent>
      </Card>

      {/* Danh sách tin tuyển dụng */}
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
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailJob(job)}
                      className="text-left font-semibold hover:text-primary hover:underline"
                    >
                      {job.title}
                    </button>
                    <Badge
                      variant="outline"
                      className={JOB_STATUS_CLASS[job.status]}
                    >
                      {tStatus(job.status)}
                    </Badge>
                    {job.company?.isLocked && (
                      <Badge variant="destructive">{t('lockedBadge')}</Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {job.company?.name ?? '—'} • {job.location} •{' '}
                    {tJob('deadline')}:{' '}
                    {job.deadline
                      ? formatDate(job.deadline, locale)
                      : tCommon('unlimited')}{' '}
                    • {t('createdAt')}: {formatDate(job.createdAt, locale)}
                  </p>

                  {job.status === 'REJECTED' && job.rejectReason && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">
                      {t('rejectReasonLabel')}: {job.rejectReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {job.status === 'PENDING' && (
                    <>
                      <Button
                        size="sm"
                        disabled={approveJob.isPending}
                        onClick={() => approveJob.mutate(job.id)}
                        className="gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t('approveBtn')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openReject(job)}
                        className="gap-1.5 text-destructive"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {t('rejectBtn')}
                      </Button>
                    </>
                  )}

                  {job.status === 'APPROVED' && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setHideTarget(job)}
                      className="gap-1.5"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      {t('hideBtn')}
                    </Button>
                  )}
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

      {/* Dialog Từ chối tin */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('rejectJobTitle')}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={rejectForm.handleSubmit((v) => {
              if (!rejectTarget) return;
              rejectJob.mutate(
                { id: rejectTarget.id, reason: v.reason },
                { onSuccess: () => setRejectTarget(null) },
              );
            })}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>{t('rejectReasonLabel')}</Label>
              <Textarea
                rows={3}
                placeholder={t('rejectReasonPlaceholder')}
                {...rejectForm.register('reason')}
              />
              {rejectForm.formState.errors.reason && (
                <p className="text-xs text-destructive">
                  {rejectForm.formState.errors.reason.message}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={rejectJob.isPending}
              >
                {t('rejectBtn')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Xác nhận ẩn tin */}
      <Dialog
        open={Boolean(hideTarget)}
        onOpenChange={(open) => !open && setHideTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmHideJobTitle')}</DialogTitle>
            <DialogDescription>
              {t('confirmHideJobDesc', { title: hideTarget?.title ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHideTarget(null)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={hideJob.isPending}
              onClick={() => {
                if (!hideTarget) return;
                hideJob.mutate(hideTarget.id, {
                  onSuccess: () => setHideTarget(null),
                });
              }}
            >
              {t('hideBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Chi tiết tin tuyển dụng */}
      <Dialog
        open={Boolean(detailJob)}
        onOpenChange={(open) => !open && setDetailJob(null)}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{t('jobDetailTitle')}</DialogTitle>
          </DialogHeader>
          {detailJob && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-semibold">{detailJob.title}</p>
                <Badge
                  variant="outline"
                  className={JOB_STATUS_CLASS[detailJob.status]}
                >
                  {tStatus(detailJob.status)}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {detailJob.company?.name ?? '—'} • {detailJob.location} •{' '}
                {formatSalary(detailJob.salaryMin, detailJob.salaryMax, locale)}
              </p>
              <div className="max-h-72 overflow-y-auto rounded-lg border border-border bg-muted/30 p-3 text-xs whitespace-pre-line text-muted-foreground">
                {detailJob.description}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Bọc Suspense để hỗ trợ đọc query string (`useSearchParams`) tương thích Next.js 16. */
export default function AdminJobsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AdminJobsContent />
    </Suspense>
  );
}
