'use client';

import { CalendarClock, FileText, Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import {
  useAdminApplicationDetail,
  useAdminApplications,
} from '@/lib/hooks/use-admin';
import type { ApplicationStatus } from '@/lib/types/application';
import { formatDate, formatDateTime } from '@/lib/utils/format';

const ALL_APPLICATION_STATUSES: ApplicationStatus[] = [
  'SUBMITTED',
  'REVIEWING',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
];

/**
 * Nội dung trang Quản lý đơn ứng tuyển (/admin/applications):
 * - Lọc theo trạng thái đơn, tìm kiếm theo tiêu đề công việc / email / tên ứng viên (debounce 350ms).
 * - Hỗ trợ đọc query ?status= và ?applicationId= khi điều hướng từ Dashboard.
 * - Click vào từng dòng để xem nhanh chi tiết đơn, lịch sử trạng thái và lịch phỏng vấn.
 */
function AdminApplicationsContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations('admin');
  const tStatus = useTranslations('status.application');
  const tCommon = useTranslations('common');

  // Đọc trực tiếp status, jobId và applicationId từ URL query string
  const rawStatus = searchParams.get('status');
  const statusFilter: ApplicationStatus | '' =
    rawStatus &&
    ALL_APPLICATION_STATUSES.includes(rawStatus as ApplicationStatus)
      ? (rawStatus as ApplicationStatus)
      : '';
  const jobIdFilter = searchParams.get('jobId') ?? '';
  const initialApplicationId = searchParams.get('applicationId');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialApplicationId,
  );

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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading } = useAdminApplications({
    status: statusFilter || undefined,
    jobId: jobIdFilter || undefined,
    keyword: debouncedKeyword || undefined,
    page,
    limit: 10,
  });

  const { data: detail, isLoading: loadingDetail } =
    useAdminApplicationDetail(selectedId);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('applicationsPageTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('applicationsPageSubtitle')}
        </p>
      </div>

      {/* Bộ lọc theo trạng thái & tìm kiếm */}
      <Card className="rounded-xl">
        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('searchApplicationsPlaceholder')}
              className="pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              updateQueryParams({ status: e.target.value || undefined });
              setPage(1);
            }}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t('allStatuses')}</option>
            {ALL_APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {tStatus(st)}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Bảng danh sách đơn ứng tuyển */}
      <Card className="rounded-xl">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              {t('noApplications')}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('jobLabel')}</TableHead>
                  <TableHead>{t('candidateLabel')}</TableHead>
                  <TableHead>{t('cvLabel')}</TableHead>
                  <TableHead>{t('appliedAtLabel')}</TableHead>
                  <TableHead>{t('allStatuses')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((app) => {
                  const meta = APPLICATION_STATUS_META[app.status];
                  return (
                    <TableRow
                      key={app.id}
                      onClick={() => setSelectedId(app.id)}
                      className="cursor-pointer transition-colors hover:bg-muted/60"
                    >
                      <TableCell>
                        <p className="font-medium">{app.job.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {app.job.company.name}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">
                          {app.candidate.candidateProfile?.fullName ||
                            app.candidate.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {app.candidate.email}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {app.cv?.fileName ?? '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(app.createdAt, locale)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={meta?.className}>
                          {tStatus(app.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Phân trang */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            {tCommon('prevPage')}
          </Button>
          <span className="text-xs text-muted-foreground">
            {tCommon('pageOf', { page, total: totalPages })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {tCommon('nextPage')}
          </Button>
        </div>
      )}

      {/* Dialog xem chi tiết đơn ứng tuyển */}
      <Dialog
        open={Boolean(selectedId)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{t('applicationDetailTitle')}</DialogTitle>
          </DialogHeader>
          {loadingDetail ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            detail && (
              <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-semibold">
                      {detail.job.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {detail.job.company.name} • {detail.job.location}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={APPLICATION_STATUS_META[detail.status]?.className}
                  >
                    {tStatus(detail.status)}
                  </Badge>
                </div>

                <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t('candidateLabel')}
                    </p>
                    <p className="font-medium">
                      {detail.candidate.candidateProfile?.fullName ||
                        detail.candidate.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {detail.candidate.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t('cvLabel')}
                    </p>
                    <p className="flex items-center gap-1.5 font-medium">
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      <span>{detail.cv?.fileName ?? '—'}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(detail.createdAt, locale)}
                    </p>
                  </div>
                </div>

                {detail.coverLetter && (
                  <div>
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
                      {t('coverLetterLabel')}
                    </p>
                    <p className="whitespace-pre-line rounded-lg border border-border p-3 text-xs">
                      {detail.coverLetter}
                    </p>
                  </div>
                )}

                {detail.interviews?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t('interviewsLabel')}
                    </p>
                    {detail.interviews.map((iv) => (
                      <div
                        key={iv.id}
                        className="flex items-start gap-2 rounded-lg border border-border p-2.5 text-xs"
                      >
                        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <div>
                          <p className="font-medium">
                            {formatDateTime(iv.scheduledAt, locale)}
                          </p>
                          {iv.location && (
                            <p className="text-muted-foreground">
                              {iv.location}
                            </p>
                          )}
                          {iv.note && (
                            <p className="text-muted-foreground">{iv.note}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {detail.statusHistory?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t('statusHistoryLabel')}
                    </p>
                    <div className="space-y-1.5">
                      {detail.statusHistory.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs"
                        >
                          <span>
                            {h.oldStatus ? `${tStatus(h.oldStatus)} → ` : ''}
                            <strong>{tStatus(h.newStatus)}</strong>
                          </span>
                          <span className="text-muted-foreground">
                            {formatDateTime(h.changedAt, locale)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Bọc Suspense để hỗ trợ đọc query string (`useSearchParams`) tương thích Next.js 16. */
export default function AdminApplicationsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AdminApplicationsContent />
    </Suspense>
  );
}
