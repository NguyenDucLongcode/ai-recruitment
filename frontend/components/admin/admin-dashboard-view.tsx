'use client';

import {
  Activity,
  Briefcase,
  Building2,
  ClipboardList,
  Clock,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import { getErrorMessage } from '@/lib/client/api-client';
import { useAdminDashboard } from '@/lib/hooks/use-admin';
import { formatDateTime } from '@/lib/utils/format';

// Dynamic import với ssr: false để tránh lỗi đo kích thước ResponsiveContainer của Recharts khi render phía server
const RecruitmentChart = dynamic(
  () =>
    import('@/components/admin/recruitment-chart').then(
      (mod) => mod.RecruitmentChart,
    ),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-lg" />,
  },
);

/**
 * Giao diện Dashboard Quản trị (/admin và /admin/dashboard):
 * Hiển thị số liệu thời gian thực từ GET /api/bff/admin/dashboard gồm:
 * - 8 thẻ thống kê tổng quan
 * - Phân bố trạng thái đơn ứng tuyển & tin tuyển dụng
 * - Thống kê sử dụng AI theo targetType
 * - Biểu đồ cột CSS 30 ngày gần nhất (recruitmentByTime)
 * - 10 hoạt động ứng tuyển mới nhất
 */
export function AdminDashboardView() {
  const locale = useLocale();
  const t = useTranslations('admin');
  const tAppStatus = useTranslations('status.application');
  const tJobStatus = useTranslations('status.job');

  const { data, isLoading, isError, error } = useAdminDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="border-destructive/40 bg-destructive/10 p-6 text-sm text-destructive">
        {error ? getErrorMessage(error) : t('dashboardLoadError')}
      </Card>
    );
  }

  const statCards = [
    {
      label: t('totalCandidates'),
      value: data.totalCandidates,
      icon: Users,
      color: 'text-blue-600 dark:text-blue-400',
      href: `${ROUTES.ADMIN.USERS}?role=CANDIDATE`,
    },
    {
      label: t('totalRecruiters'),
      value: data.totalRecruiters,
      icon: UserCheck,
      color: 'text-violet-600 dark:text-violet-400',
      href: `${ROUTES.ADMIN.USERS}?role=RECRUITER`,
    },
    {
      label: t('totalCompanies'),
      value: data.totalCompanies,
      icon: Building2,
      color: 'text-emerald-600 dark:text-emerald-400',
      href: ROUTES.ADMIN.COMPANIES,
    },
    {
      label: t('totalJobs'),
      value: data.totalJobs,
      icon: Briefcase,
      color: 'text-indigo-600 dark:text-indigo-400',
      href: ROUTES.ADMIN.JOBS,
    },
    {
      label: t('totalApplications'),
      value: data.totalApplications,
      icon: ClipboardList,
      color: 'text-cyan-600 dark:text-cyan-400',
      href: ROUTES.ADMIN.APPLICATIONS,
    },
    {
      label: t('activeJobs'),
      value: data.activeJobs,
      icon: Activity,
      color: 'text-green-600 dark:text-green-400',
      href: `${ROUTES.ADMIN.JOBS}?status=APPROVED`,
    },
    {
      label: t('pendingJobs'),
      value: data.pendingJobs,
      icon: Clock,
      color: 'text-amber-600 dark:text-amber-400',
      href: `${ROUTES.ADMIN.JOBS}?status=PENDING`,
    },
    {
      label: t('pendingCompanies'),
      value: data.pendingCompanies,
      icon: Building2,
      color: 'text-orange-600 dark:text-orange-400',
      href: `${ROUTES.ADMIN.COMPANIES}?verificationStatus=PENDING`,
    },
  ];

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

      {/* 8 Thẻ thống kê tổng quan — bấm để chuyển tới trang danh sách kèm bộ lọc tương ứng */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="block group">
              <Card className="h-full cursor-pointer rounded-xl transition-all hover:border-primary/50 hover:shadow-md">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                    {card.label}
                  </CardTitle>
                  <Icon className={`h-4 w-4 ${card.color}`} />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{card.value}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Phân bố trạng thái & AI Usage */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {t('appsByStatusTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {(data.applicationsByStatus ?? []).map((item) => {
              const meta = APPLICATION_STATUS_META[item.status];
              return (
                <Link
                  key={item.status}
                  href={`${ROUTES.ADMIN.APPLICATIONS}?status=${item.status}`}
                >
                  <Badge
                    variant="outline"
                    className={`cursor-pointer transition-opacity hover:opacity-80 ${meta?.className ?? ''}`}
                  >
                    {tAppStatus(item.status)}: {item.count}
                  </Badge>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {t('jobsByStatusTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {(data.jobsByStatus ?? []).map((item) => (
              <Link
                key={item.status}
                href={`${ROUTES.ADMIN.JOBS}?status=${item.status}`}
              >
                <Badge
                  variant="secondary"
                  className="cursor-pointer transition-opacity hover:opacity-80"
                >
                  {tJobStatus(item.status)}: {item.count}
                </Badge>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>{t('aiUsageTitle')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm font-semibold text-primary">
              {t('aiTotalCalls', { count: data.aiUsage?.totalCalls ?? 0 })}
            </p>
            <div className="flex flex-wrap gap-2">
              {(data.aiUsage?.byTargetType ?? []).map((item) => (
                <Badge key={item.targetType} variant="outline">
                  {item.targetType}: {item.count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Biểu đồ Recharts 30 ngày & Hoạt động gần nhất */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {t('recruitmentChartTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RecruitmentChart data={data.recruitmentByTime ?? []} />
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {t('recentActivityTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data.recentActivity ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('noRecentActivity')}
              </p>
            ) : (
              (data.recentActivity ?? []).map((act) => {
                const meta = APPLICATION_STATUS_META[act.status];
                return (
                  <Link
                    key={act.applicationId}
                    href={`${ROUTES.ADMIN.APPLICATIONS}?applicationId=${act.applicationId}`}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-xs transition-colors hover:bg-muted/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{act.jobTitle}</p>
                      <p className="truncate text-muted-foreground">
                        {act.candidateEmail} •{' '}
                        {formatDateTime(act.createdAt, locale)}
                      </p>
                    </div>
                    <Badge variant="outline" className={meta?.className}>
                      {tAppStatus(act.status)}
                    </Badge>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
