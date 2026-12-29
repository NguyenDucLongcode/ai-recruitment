'use client';

import {
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { ApplyDialog, type ApplyDialogJob } from '@/components/candidate/apply-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import { getErrorMessage } from '@/lib/client/api-client';
import { useSuggestJobs } from '@/lib/hooks/use-ai';
import {
  getApplyActionState,
  useMyApplicationsMap,
} from '@/lib/hooks/use-application';
import { formatSalary } from '@/lib/utils/format';

const EMPLOYMENT_KEYS = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'REMOTE',
  'CONTRACT',
] as const;

/**
 * Hiển thị danh sách việc làm gợi ý bởi AI theo CV (`cvId`):
 * - Dùng `useMyApplicationsMap()` + `getApplyActionState()` để đồng bộ trạng thái nút ứng tuyển.
 * - Dùng `ApplyDialog` dùng chung và preselect đúng `cvId` hiện tại.
 */
export function SuggestedJobs({
  cvId,
  enabled = true,
}: {
  cvId?: string;
  enabled?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations('ai');
  const tJob = useTranslations('job');
  const tStatus = useTranslations('status.application');

  const { data, isLoading, isError, error } = useSuggestJobs(cvId, enabled);
  const { data: applicationsMap } = useMyApplicationsMap();

  const [applyTarget, setApplyTarget] = useState<ApplyDialogJob | null>(null);

  if (!cvId) {
    return (
      <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
        {t('noCvOption')}
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>{t('suggestLoading')}</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {getErrorMessage(error)}
      </div>
    );
  }

  const suggestions = data?.suggestions ?? [];

  if (suggestions.length === 0) {
    return (
      <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
        {t('suggestEmpty')}
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {suggestions.map((item) => {
          const empKey = EMPLOYMENT_KEYS.includes(
            item.employmentType as (typeof EMPLOYMENT_KEYS)[number],
          )
            ? (item.employmentType as (typeof EMPLOYMENT_KEYS)[number])
            : null;

          const detailHref = `${ROUTES.CANDIDATE.JOBS}/${item.jobId}?cvId=${encodeURIComponent(cvId)}`;
          const actionState = getApplyActionState(
            applicationsMap?.get(item.jobId) ?? null,
          );

          return (
            <Card
              key={item.jobId}
              className="flex flex-col justify-between transition-shadow hover:shadow-md"
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {item.companyName ?? '—'}
                      </span>
                    </div>
                    <CardTitle className="line-clamp-2 text-base">
                      <Link
                        href={detailHref}
                        className="hover:text-primary hover:underline"
                      >
                        {item.jobTitle ?? item.jobId}
                      </Link>
                    </CardTitle>
                  </div>

                  <Badge className="shrink-0 gap-1 bg-primary/15 text-primary hover:bg-primary/20">
                    <Sparkles className="h-3 w-3" />
                    {t('similarityLabel', {
                      score: Math.round(item.similarity ?? 0),
                    })}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  {item.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.location}
                    </span>
                  )}
                  {item.employmentType && (
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5" />
                      {empKey
                        ? tJob(`employmentTypes.${empKey}`)
                        : item.employmentType}
                    </span>
                  )}
                </div>

                <p className="text-sm font-semibold text-primary">
                  {formatSalary(item.salaryMin, item.salaryMax, locale)}
                </p>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, item.similarity ?? 0))}%`,
                    }}
                  />
                </div>

                {(item.matchedSkills ?? []).length > 0 && (
                  <div className="space-y-1">
                    <p className="font-medium text-emerald-700 dark:text-emerald-300">
                      {t('matchedSkills')}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {item.matchedSkills.map((sk, idx) => (
                        <Badge
                          key={idx}
                          variant="outline"
                          className="border-emerald-300 bg-emerald-50 text-[11px] text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                        >
                          {sk}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {(item.missingSkills ?? []).length > 0 && (
                  <div className="space-y-1">
                    <p className="font-medium text-amber-700 dark:text-amber-300">
                      {t('missingSkills')}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {item.missingSkills.map((sk, idx) => (
                        <Badge
                          key={idx}
                          variant="secondary"
                          className="text-[11px]"
                        >
                          {sk}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {item.reason && (
                  <p className="line-clamp-2 text-muted-foreground">
                    {item.reason}
                  </p>
                )}
              </CardContent>

              <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <Link
                  href={detailHref}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {tJob('viewDetail')}
                </Link>

                {actionState.state === 'CAN_APPLY' && (
                  <Button
                    size="sm"
                    onClick={() =>
                      setApplyTarget({
                        id: item.jobId,
                        title: item.jobTitle ?? item.jobId,
                        companyName: item.companyName,
                      })
                    }
                    className="gap-1.5"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {t('quickApplyBtn')}
                  </Button>
                )}

                {actionState.state === 'CAN_REAPPLY' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setApplyTarget({
                        id: item.jobId,
                        title: item.jobTitle ?? item.jobId,
                        companyName: item.companyName,
                      })
                    }
                    className="gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {tJob('reapplyNow')}
                  </Button>
                )}

                {actionState.state === 'APPLIED' && (
                  <div className="flex items-center gap-2">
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
                    <Link
                      href={`${ROUTES.CANDIDATE.APPLICATIONS}/${actionState.applicationId}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{tJob('viewApplication')}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <ApplyDialog
        job={applyTarget}
        open={Boolean(applyTarget)}
        onOpenChange={(open) => !open && setApplyTarget(null)}
        defaultCvId={cvId}
      />
    </>
  );
}
