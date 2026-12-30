'use client';

import {
  ArrowLeft,
  Building2,
  Calendar,
  FileText,
  Undo2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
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
import { Skeleton } from '@/components/ui/skeleton';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import {
  useMyApplicationDetail,
  useWithdrawApplication,
} from '@/lib/hooks/use-application';
import { formatDateTime } from '@/lib/utils/format';

export default function CandidateApplicationDetailPage() {
  const locale = useLocale();
  const t = useTranslations('application');
  const tStatus = useTranslations('status.application');
  const tCommon = useTranslations('common');

  const params = useParams<{ id: string }>();
  const { data: app, isLoading, isError } = useMyApplicationDetail(params.id);
  const withdrawMutation = useWithdrawApplication();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  if (isError || !app) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        {t('notFound')}
      </Card>
    );
  }

  const meta = APPLICATION_STATUS_META[app.status];
  const canWithdraw =
    app.status === 'SUBMITTED' || app.status === 'REVIEWING';

  return (
    <div className="space-y-6">
      <Link
        href={ROUTES.CANDIDATE.APPLICATIONS}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-xl">{app.job?.title}</CardTitle>
              <Badge variant="outline" className={meta.className}>
                {tStatus(meta.labelKey)}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {app.job?.company?.name}
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" />
                {app.cvFile?.fileName}
              </span>
              <span>
                {t('submittedAt', {
                  date: formatDateTime(app.createdAt, locale),
                })}
              </span>
            </div>
          </div>

          {canWithdraw && (
            <Button
              variant="destructive"
              size="sm"
              disabled={withdrawMutation.isPending}
              onClick={() => setConfirmOpen(true)}
            >
              <Undo2 className="mr-1.5 h-3.5 w-3.5" />
              {t('withdraw')}
            </Button>
          )}
        </CardHeader>

        {app.coverLetter && (
          <CardContent className="border-t border-border pt-4">
            <h3 className="mb-1 text-sm font-semibold">{t('coverLetter')}</h3>
            <p className="whitespace-pre-line text-sm text-muted-foreground">
              {app.coverLetter}
            </p>
          </CardContent>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('historyTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 border-l-2 border-border pl-4">
              {(app.statusHistories ?? []).map((h) => (
                <div key={h.id} className="space-y-1">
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-primary" />
              {t('interviewsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(app.interviews ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('noInterviews')}
              </p>
            ) : (
              app.interviews?.map((iv) => (
                <div
                  key={iv.id}
                  className="space-y-1.5 rounded-lg border border-border p-3 text-sm"
                >
                  <p className="font-medium">
                    {formatDateTime(iv.scheduledAt, locale)}
                  </p>
                  <InterviewLocation location={iv.location} />
                  {iv.note && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {renderTextWithLinks(
                        t('interviewNote', { note: iv.note }),
                      )}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('withdrawDialogTitle')}</DialogTitle>
            <DialogDescription>{t('withdrawDialogDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={withdrawMutation.isPending}
              onClick={() => {
                withdrawMutation.mutate(app.id, {
                  onSuccess: () => setConfirmOpen(false),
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
