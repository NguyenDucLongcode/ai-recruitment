'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Lock,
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
  useAdminCompanies,
  useLockCompany,
  useRejectCompany,
  useVerifyCompany,
} from '@/lib/hooks/use-admin';
import type { Company, CompanyVerificationStatus } from '@/lib/types/company';
import { formatDate } from '@/lib/utils/format';
import {
  createRejectReasonSchema,
  type RejectReasonFormValues,
} from '@/lib/validators/admin.schema';

const COMPANY_STATUS_CLASS: Record<CompanyVerificationStatus, string> = {
  PENDING:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  VERIFIED:
    'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  REJECTED:
    'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

/**
 * Trang Quản lý Doanh nghiệp (/admin/companies):
 * - Lọc theo verificationStatus, tìm kiếm theo tên (debounce 350ms), phân trang.
 * - Xác minh (PENDING/REJECTED -> VERIFIED), Từ chối (PENDING -> REJECTED kèm lý do), Khóa công ty vi phạm.
 */
function AdminCompaniesContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations('admin');
  const tStatus = useTranslations('status.company');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  // Đọc trực tiếp verificationStatus từ URL query string để đồng bộ 2 chiều với dropdown
  const rawStatus = searchParams.get('verificationStatus');
  const statusFilter: CompanyVerificationStatus | '' =
    rawStatus === 'PENDING' ||
    rawStatus === 'VERIFIED' ||
    rawStatus === 'REJECTED'
      ? rawStatus
      : '';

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

  const [detailCompany, setDetailCompany] = useState<Company | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Company | null>(null);
  const [lockTarget, setLockTarget] = useState<Company | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading } = useAdminCompanies({
    verificationStatus: statusFilter,
    keyword: debouncedKeyword,
    page,
    limit: 10,
  });

  const verifyCompany = useVerifyCompany();
  const rejectCompany = useRejectCompany();
  const lockCompany = useLockCompany();

  const rejectSchema = useMemo(
    () => createRejectReasonSchema((key) => tVal(key)),
    [tVal],
  );

  const rejectForm = useForm<RejectReasonFormValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
  });

  const openReject = (c: Company) => {
    rejectForm.reset({ reason: '' });
    setRejectTarget(c);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('companiesPageTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('companiesPageSubtitle')}
        </p>
      </div>

      {/* Bộ lọc */}
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t('searchCompanyPlaceholder')}
              className="pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => {
              updateQueryParams({
                verificationStatus: e.target.value || undefined,
              });
              setPage(1);
            }}
          >
            <option value="">{t('allStatuses')}</option>
            <option value="PENDING">{tStatus('PENDING')}</option>
            <option value="VERIFIED">{tStatus('VERIFIED')}</option>
            <option value="REJECTED">{tStatus('REJECTED')}</option>
          </select>
        </CardContent>
      </Card>

      {/* Danh sách doanh nghiệp */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t('noCompanies')}
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((company) => {
            const initials = company.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .join('');

            return (
              <Card key={company.id}>
                <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-primary/10 text-sm font-bold text-primary">
                      {company.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={
                            company.logoUrl.startsWith('/api/companies/')
                              ? company.logoUrl.replace(
                                  '/api/companies/',
                                  '/api/bff/companies/',
                                )
                              : `/api/bff/companies/${company.id}/logo`
                          }
                          alt={company.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{initials}</span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailCompany(company)}
                          className="text-left font-semibold hover:text-primary hover:underline"
                        >
                          {company.name}
                        </button>
                        <Badge
                          variant="outline"
                          className={
                            COMPANY_STATUS_CLASS[company.verificationStatus]
                          }
                        >
                          {tStatus(company.verificationStatus)}
                        </Badge>
                        {company.isLocked && (
                          <Badge variant="destructive">{t('lockedBadge')}</Badge>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        {company.contactEmail ?? '—'} • {t('createdAt')}:{' '}
                        {formatDate(company.createdAt, locale)}
                      </p>

                      {company.verificationStatus === 'REJECTED' &&
                        company.rejectedReason && (
                          <p className="text-xs text-rose-600 dark:text-rose-400">
                            {t('rejectReasonLabel')}: {company.rejectedReason}
                          </p>
                        )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(company.verificationStatus === 'PENDING' ||
                      company.verificationStatus === 'REJECTED') && (
                      <Button
                        size="sm"
                        disabled={verifyCompany.isPending}
                        onClick={() => verifyCompany.mutate(company.id)}
                        className="gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t('verifyBtn')}
                      </Button>
                    )}

                    {company.verificationStatus === 'PENDING' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openReject(company)}
                        className="gap-1.5 text-destructive"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {t('rejectBtn')}
                      </Button>
                    )}

                    {company.verificationStatus === 'VERIFIED' &&
                      !company.isLocked && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setLockTarget(company)}
                          className="gap-1.5"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {t('lockCompanyBtn')}
                        </Button>
                      )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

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

      {/* Dialog Từ chối kèm lý do */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => !open && setRejectTarget(null)}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t('rejectCompanyTitle')}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={rejectForm.handleSubmit((v) => {
              if (!rejectTarget) return;
              rejectCompany.mutate(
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
                disabled={rejectCompany.isPending}
              >
                {t('rejectBtn')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Xác nhận khóa doanh nghiệp */}
      <Dialog
        open={Boolean(lockTarget)}
        onOpenChange={(open) => !open && setLockTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmLockCompanyTitle')}</DialogTitle>
            <DialogDescription>
              {t('confirmLockCompanyDesc', { name: lockTarget?.name ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLockTarget(null)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={lockCompany.isPending}
              onClick={() => {
                if (!lockTarget) return;
                lockCompany.mutate(lockTarget.id, {
                  onSuccess: () => setLockTarget(null),
                });
              }}
            >
              {t('lockCompanyBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Chi tiết doanh nghiệp */}
      <Dialog
        open={Boolean(detailCompany)}
        onOpenChange={(open) => !open && setDetailCompany(null)}
      >
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{t('companyDetailTitle')}</DialogTitle>
          </DialogHeader>
          {detailCompany && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-semibold">{detailCompany.name}</p>
                <Badge
                  variant="outline"
                  className={
                    COMPANY_STATUS_CLASS[detailCompany.verificationStatus]
                  }
                >
                  {tStatus(detailCompany.verificationStatus)}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {detailCompany.contactEmail ?? '—'} •{' '}
                {detailCompany.address ?? '—'}
              </p>
              {detailCompany.description && (
                <p className="whitespace-pre-line rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                  {detailCompany.description}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Bọc Suspense để hỗ trợ đọc query string (`useSearchParams`) tương thích Next.js 16. */
export default function AdminCompaniesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AdminCompaniesContent />
    </Suspense>
  );
}
