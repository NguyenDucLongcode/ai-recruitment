'use client';

import {
  Briefcase,
  Search,
  Sparkles,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { ApplyDialog, type ApplyDialogJob } from '@/components/candidate/apply-dialog';
import { JobCard } from '@/components/candidate/job-card';
import { SuggestedJobs } from '@/components/candidate/suggested-jobs';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMyApplicationsMap } from '@/lib/hooks/use-application';
import { useCvs } from '@/lib/hooks/use-candidate';
import { useJobs } from '@/lib/hooks/use-job';

const EMPLOYMENT_KEYS = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'REMOTE',
  'CONTRACT',
] as const;

function CandidateJobsContent() {
  const t = useTranslations('job');
  const tCommon = useTranslations('common');
  const tAi = useTranslations('ai');
  const searchParams = useSearchParams();
  const initialCvId = searchParams.get('cvId') ?? '';

  const [activeTab, setActiveTab] = useState<'all' | 'matching'>(
    initialCvId ? 'matching' : 'all',
  );
  const [manualCvId, setManualCvId] = useState(initialCvId);
  const [applyTarget, setApplyTarget] = useState<ApplyDialogJob | null>(null);

  const { data: cvs = [] } = useCvs();
  const { data: applicationsMap } = useMyApplicationsMap();

  // Suy diễn CV đang chọn (nếu chưa chọn thủ công thì ưu tiên CV mặc định) để tránh setState trong useEffect
  const selectedCvId = useMemo(() => {
    if (manualCvId) return manualCvId;
    if (cvs.length === 0) return '';
    return (cvs.find((c) => c.isDefault) ?? cvs[0]).id;
  }, [manualCvId, cvs]);
  const setSelectedCvId = setManualCvId;

  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [experienceRequired, setExperienceRequired] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useJobs({
    q: q || undefined,
    location: location || undefined,
    salaryMin: salaryMin ? Number(salaryMin) : undefined,
    salaryMax: salaryMax ? Number(salaryMax) : undefined,
    experienceRequired: experienceRequired
      ? Number(experienceRequired)
      : undefined,
    employmentType: employmentType || undefined,
    page,
    limit: 9,
  });

  const resetFilters = () => {
    setQ('');
    setLocation('');
    setSalaryMin('');
    setSalaryMax('');
    setExperienceRequired('');
    setEmploymentType('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('pageTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pageSubtitle')}</p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'all' | 'matching')}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="all" className="gap-1.5">
            <Briefcase className="h-4 w-4" />
            {t('tabAllJobs')}
          </TabsTrigger>
          <TabsTrigger value="matching" className="gap-1.5">
            <Sparkles className="h-4 w-4" />
            {t('tabMatchingJobs')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-6">
          {/* Bộ lọc tìm kiếm */}
          <Card>
            <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={t('searchPlaceholder')}
                  className="pl-9"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <Input
                placeholder={t('locationPlaceholder')}
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setPage(1);
                }}
              />
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                value={employmentType}
                onChange={(e) => {
                  setEmploymentType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t('allTypes')}</option>
                {EMPLOYMENT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t(`employmentTypes.${key}`)}
                  </option>
                ))}
              </select>
              <Input
                type="number"
                placeholder={t('salaryMinPlaceholder')}
                value={salaryMin}
                onChange={(e) => {
                  setSalaryMin(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                type="number"
                placeholder={t('salaryMaxPlaceholder')}
                value={salaryMax}
                onChange={(e) => {
                  setSalaryMax(e.target.value);
                  setPage(1);
                }}
              />
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder={t('expPlaceholder')}
                  value={experienceRequired}
                  onChange={(e) => {
                    setExperienceRequired(e.target.value);
                    setPage(1);
                  }}
                />
                <Button variant="outline" onClick={resetFilters}>
                  {tCommon('resetFilter')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Kết quả */}
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-56 w-full rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center text-sm text-destructive">
              {t('loadError')}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              {t('empty')}
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {data.items.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    application={applicationsMap?.get(job.id) ?? null}
                    onOpenApply={(j) =>
                      setApplyTarget({
                        id: j.id,
                        title: j.title,
                        companyName: j.company?.name,
                      })
                    }
                  />
                ))}
              </div>

              {data.meta.totalPages > 1 && (
                <div className="flex items-center justify-center gap-3">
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
            </>
          )}
        </TabsContent>

        <TabsContent value="matching" className="space-y-4">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium">
                {t('selectCvForSuggest')}
              </span>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm sm:max-w-md"
                value={selectedCvId}
                onChange={(e) => setSelectedCvId(e.target.value)}
              >
                {cvs.length === 0 ? (
                  <option value="">{tAi('noCvOption')}</option>
                ) : (
                  cvs.map((cv) => (
                    <option key={cv.id} value={cv.id}>
                      {cv.fileName} {cv.isDefault ? tAi('defaultTag') : ''}
                    </option>
                  ))
                )}
              </select>
            </CardContent>
          </Card>

          <SuggestedJobs
            cvId={selectedCvId}
            enabled={activeTab === 'matching'}
          />
        </TabsContent>
      </Tabs>

      {/* Dialog ứng tuyển dùng chung ngay trên danh sách việc làm */}
      <ApplyDialog
        job={applyTarget}
        open={Boolean(applyTarget)}
        onOpenChange={(open) => !open && setApplyTarget(null)}
      />
    </div>
  );
}

export default function CandidateJobsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      }
    >
      <CandidateJobsContent />
    </Suspense>
  );
}
