'use client';

import { Briefcase, ClipboardList, FileText, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ROUTES } from '@/lib/constants/routes';
import { useMyApplications } from '@/lib/hooks/use-application';
import { useCvs } from '@/lib/hooks/use-candidate';

export default function CandidateDashboardPage() {
  const t = useTranslations('candidate');
  const { data: cvs } = useCvs();
  const { data: apps } = useMyApplications({ page: 1, limit: 5 });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('dashboardTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('dashboardSubtitle')}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('uploadedCvs')}
            </CardTitle>
            <FileText className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cvs?.length ?? 0}</div>
            <Link
              href={ROUTES.CANDIDATE.CVS}
              className="text-xs text-primary hover:underline"
            >
              {t('manageCvs')}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('submittedApps')}
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{apps?.meta.total ?? 0}</div>
            <Link
              href={ROUTES.CANDIDATE.APPLICATIONS}
              className="text-xs text-primary hover:underline"
            >
              {t('trackApps')}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('findJobs')}
            </CardTitle>
            <Briefcase className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground">
              {t('exploreOpportunities')}
            </div>
            <Link
              href={ROUTES.CANDIDATE.JOBS}
              className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
            >
              {t('viewJobs')}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('aiAnalyzer')}
            </CardTitle>
            <Sparkles className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground">
              {t('scoreAndSuggestCv')}
            </div>
            <Link
              href={ROUTES.CANDIDATE.AI_CV_ANALYZER}
              className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
            >
              {t('analyzeNow')}
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
