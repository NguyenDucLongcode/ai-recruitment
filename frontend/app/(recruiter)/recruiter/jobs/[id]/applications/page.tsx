'use client';

import {
  ArrowLeft,
  Eye,
  FileText,
  Loader2,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import { getErrorMessage } from '@/lib/client/api-client';
import {
  useMatchCvJob,
  useMatchRanking,
  type MatchCvJobResult,
} from '@/lib/hooks/use-ai';
import { useApplicationsByJob } from '@/lib/hooks/use-application';
import { useMyJobDetail } from '@/lib/hooks/use-job';
import type { ApplicationStatus } from '@/lib/types/application';
import { formatDateTime } from '@/lib/utils/format';

/**
 * Trang danh sách ứng viên ứng tuyển vào một tin tuyển dụng (/recruiter/jobs/[id]/applications):
 * - Lọc theo trạng thái đơn, phân trang.
 * - Nút "AI Matching & Xếp hạng" gọi GET /api/bff/ai/match/ranking?jobId=...
 * - Nút "Chấm điểm AI" cho từng CV gọi POST /api/bff/ai/match.
 */
export default function RecruiterJobApplicationsPage() {
  const params = useParams<{ id: string }>();
  const jobId = params.id;
  const locale = useLocale();

  const t = useTranslations('recruiter');
  const tAi = useTranslations('ai');
  const tApp = useTranslations('application');
  const tStatus = useTranslations('status.application');
  const tCommon = useTranslations('common');

  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [showRanking, setShowRanking] = useState(false);
  const [matchModalResult, setMatchModalResult] =
    useState<MatchCvJobResult | null>(null);

  const { data: job } = useMyJobDetail(jobId);
  const { data, isLoading } = useApplicationsByJob(jobId, {
    status: statusFilter,
    page,
    limit: 20,
  });
  const rankingQuery = useMatchRanking({ jobId, sortBy: 'score' }, showRanking);
  const matchMutation = useMatchCvJob();

  return (
    <div className="space-y-6">
      <Link
        href={`${ROUTES.RECRUITER.JOBS}/${jobId}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tCommon('back')}
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('jobAppsTitle')} {job ? `— ${job.title}` : ''}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('jobAppsSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ApplicationStatus | '');
              setPage(1);
            }}
          >
            <option value="">{tApp('allStatuses')}</option>
            {Object.entries(APPLICATION_STATUS_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {tStatus(meta.labelKey)}
              </option>
            ))}
          </select>

          <Button
            size="sm"
            onClick={() => setShowRanking(true)}
            disabled={rankingQuery.isFetching}
            className="gap-1.5"
          >
            {rankingQuery.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {t('runRankingBtn')}
          </Button>
        </div>
      </div>

      {/* Bảng xếp hạng AI nếu đã bật */}
      {showRanking && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>{t('rankingTitle')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {rankingQuery.isLoading || rankingQuery.isFetching ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>{t('rankingLoading')}</span>
              </div>
            ) : rankingQuery.isError ? (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                {getErrorMessage(rankingQuery.error)}
              </div>
            ) : (rankingQuery.data?.items ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('noApplications')}
              </p>
            ) : (
              <div className="space-y-3">
                {rankingQuery.data?.items.map((item, idx) => (
                  <div
                    key={item.applicationId}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">#{idx + 1}</Badge>
                        <Link
                          href={`${ROUTES.RECRUITER.APPLICATIONS}/${item.applicationId}`}
                          className="font-semibold hover:text-primary"
                        >
                          {item.candidateName || item.candidateEmail}
                        </Link>
                        <Badge className="bg-primary/15 text-primary hover:bg-primary/20">
                          {t('matchScore', {
                            score: Math.round(item.overallScore ?? 0),
                          })}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.candidateEmail} • {item.cvFileName}
                      </p>
                      {item.explanation && (
                        <p className="text-xs text-muted-foreground">
                          {item.explanation}
                        </p>
                      )}
                    </div>

                    <Link
                      href={`${ROUTES.RECRUITER.APPLICATIONS}/${item.applicationId}`}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                      })}
                    >
                      {tApp('viewDetail')}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Danh sách ứng viên */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t('noApplications')}
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((app) => {
            const meta = APPLICATION_STATUS_META[app.status];
            const displayName =
              app.candidate?.candidateProfile?.fullName ||
              app.candidate?.email ||
              app.candidateId;

            return (
              <Card key={app.id}>
                <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`${ROUTES.RECRUITER.APPLICATIONS}/${app.id}`}
                        className="font-semibold hover:text-primary"
                      >
                        {displayName}
                      </Link>
                      <Badge variant="outline" className={meta.className}>
                        {tStatus(meta.labelKey)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {app.candidate?.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" />
                          {app.candidate.email}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {app.cvFile?.fileName ?? 'CV'}
                      </span>
                      <span>
                        {tApp('submittedDate', {
                          date: formatDateTime(app.createdAt, locale),
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={matchMutation.isPending}
                      onClick={() =>
                        matchMutation.mutate(
                          { jobId, cvId: app.cvId },
                          { onSuccess: (res) => setMatchModalResult(res) },
                        )
                      }
                    >
                      {matchMutation.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {t('matchSingleBtn')}
                    </Button>

                    <Link
                      href={`${ROUTES.RECRUITER.APPLICATIONS}/${app.id}`}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                        className: 'gap-1.5',
                      })}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {tApp('viewDetail')}
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog kết quả AI Match từng CV */}
      <Dialog
        open={Boolean(matchModalResult)}
        onOpenChange={(open) => !open && setMatchModalResult(null)}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {t('matchScore', {
                score: Math.round(matchModalResult?.overallScore ?? 0),
              })}
            </DialogTitle>
          </DialogHeader>
          {matchModalResult && (
            <div className="space-y-4 text-sm">
              {matchModalResult.explanation && (
                <p className="text-muted-foreground">
                  {matchModalResult.explanation}
                </p>
              )}

              {(matchModalResult.matchedSkills ?? []).length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {tAi('matchedSkills')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {matchModalResult.matchedSkills.map((s, i) => (
                      <Badge key={i} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {(matchModalResult.missingSkills ?? []).length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    {tAi('missingSkills')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {matchModalResult.missingSkills.map((s, i) => (
                      <Badge key={i} variant="outline">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {(matchModalResult.criteria ?? []).length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  {matchModalResult.criteria?.map((c, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-border p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>{c.name}</span>
                        <span>{c.score}/100</span>
                      </div>
                      <p className="mt-1 text-muted-foreground">{c.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
