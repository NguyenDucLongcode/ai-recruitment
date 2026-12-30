'use client';

import { Loader2, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ROUTES } from '@/lib/constants/routes';
import { getErrorMessage } from '@/lib/client/api-client';
import { useMatchRanking } from '@/lib/hooks/use-ai';
import { useMyJobs } from '@/lib/hooks/use-job';

/**
 * Trang AI Matching & Xếp hạng ứng viên dành riêng cho Recruiter (/recruiter/ai/matching).
 */
export default function RecruiterAiMatchingPage() {
  const t = useTranslations('recruiter');
  const tApp = useTranslations('application');
  const tStatus = useTranslations('status.job');

  const { data: jobsData } = useMyJobs({ page: 1, limit: 50 });
  const jobs = jobsData?.items ?? [];
  const [selectedJobId, setSelectedJobId] = useState('');
  const [runTrigger, setRunTrigger] = useState(false);

  const rankingQuery = useMatchRanking(
    { jobId: selectedJobId, sortBy: 'score' },
    runTrigger && Boolean(selectedJobId),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('aiMatchingPageTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('aiMatchingPageSubtitle')}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('selectJobLabel')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            className="flex h-9 flex-1 rounded-md border border-input bg-background px-3 py-1 text-sm"
            value={selectedJobId}
            onChange={(e) => {
              setSelectedJobId(e.target.value);
              setRunTrigger(false);
            }}
          >
            <option value="">{t('selectJobPlaceholder')}</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({tStatus(j.status)})
              </option>
            ))}
          </select>

          <Button
            disabled={!selectedJobId || rankingQuery.isFetching}
            onClick={() => setRunTrigger(true)}
            className="gap-1.5"
          >
            {rankingQuery.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {t('runRankingBtn')}
          </Button>
        </CardContent>
      </Card>

      {runTrigger && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('rankingTitle')}</CardTitle>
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
                    className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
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
    </div>
  );
}
