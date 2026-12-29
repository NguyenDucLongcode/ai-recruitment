'use client';

import { Building2, Eye, FileText, Undo2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import {
  useMyApplications,
  useWithdrawApplication,
} from '@/lib/hooks/use-application';
import type { ApplicationStatus } from '@/lib/types/application';
import { formatDateTime } from '@/lib/utils/format';

export default function CandidateApplicationsPage() {
  const locale = useLocale();
  const t = useTranslations('application');
  const tStatus = useTranslations('status.application');
  const tCommon = useTranslations('common');

  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [withdrawId, setWithdrawId] = useState<string | null>(null);

  const { data, isLoading } = useMyApplications({
    status: statusFilter,
    page,
    limit: 10,
  });
  const withdrawMutation = useWithdrawApplication();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('pageTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('pageSubtitle')}</p>
        </div>

        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ApplicationStatus | '');
            setPage(1);
          }}
        >
          <option value="">{t('allStatuses')}</option>
          {Object.entries(APPLICATION_STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {tStatus(meta.labelKey)}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t('empty')}
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((app) => {
            const meta = APPLICATION_STATUS_META[app.status];
            const canWithdraw =
              app.status === 'SUBMITTED' || app.status === 'REVIEWING';

            return (
              <Card key={app.id}>
                <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`${ROUTES.CANDIDATE.APPLICATIONS}/${app.id}`}
                        className="font-semibold hover:text-primary"
                      >
                        {app.job?.title ?? '—'}
                      </Link>
                      <Badge variant="outline" className={meta.className}>
                        {tStatus(meta.labelKey)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {app.job?.company?.name ?? '—'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {app.cvFile?.fileName ?? 'CV'}
                      </span>
                      <span>
                        {t('submittedDate', {
                          date: formatDateTime(app.createdAt, locale),
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`${ROUTES.CANDIDATE.APPLICATIONS}/${app.id}`}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                      })}
                    >
                      <Eye className="mr-1.5 h-3.5 w-3.5" />
                      {t('viewDetail')}
                    </Link>
                    {canWithdraw && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setWithdrawId(app.id)}
                      >
                        <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                        {t('withdraw')}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(withdrawId)}
        onOpenChange={(open) => !open && setWithdrawId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('withdrawDialogTitle')}</DialogTitle>
            <DialogDescription>{t('withdrawDialogDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawId(null)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={withdrawMutation.isPending}
              onClick={() => {
                if (!withdrawId) return;
                withdrawMutation.mutate(withdrawId, {
                  onSuccess: () => setWithdrawId(null),
                });
              }}
            >
              {t('withdrawConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
