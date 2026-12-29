'use client';

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ROUTES } from '@/lib/constants/routes';
import { useMyJobs } from '@/lib/hooks/use-job';

/**
 * Trang tổng quan Ứng viên cho Recruiter (/recruiter/applications):
 * Cho phép chọn nhanh một tin tuyển dụng của công ty để xem danh sách ứng viên tương ứng.
 */
export default function RecruiterApplicationsOverviewPage() {
  const t = useTranslations('recruiter');
  const tStatus = useTranslations('status.job');
  const [selectedJobId, setSelectedJobId] = useState('');

  const { data: jobsData, isLoading } = useMyJobs({ page: 1, limit: 50 });
  const jobs = jobsData?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('candidatesCard')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('appsOverviewHint')}</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : jobs.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t('noJobs')}
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('selectJobLabel')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm sm:max-w-lg"
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
            >
              <option value="">{t('selectJobPlaceholder')}</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({tStatus(j.status)})
                </option>
              ))}
            </select>

            <div className="grid gap-3 md:grid-cols-2">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium">{job.title}</p>
                    <Badge variant="outline">{tStatus(job.status)}</Badge>
                  </div>
                  <Link
                    href={`${ROUTES.RECRUITER.JOBS}/${job.id}/applications`}
                    className={buttonVariants({
                      size: 'sm',
                      variant:
                        selectedJobId === job.id ? 'default' : 'outline',
                      className: 'shrink-0 gap-1.5',
                    })}
                  >
                    <Users className="h-3.5 w-3.5" />
                    {t('viewApplications')}
                  </Link>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
