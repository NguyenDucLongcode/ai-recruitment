import { Briefcase, Building2, ShieldCheck, Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

// Đảm bảo route /admin hoạt động ổn định với Cache Components / Partial Prefetching của Next.js 16
export const instant = false;

export default async function AdminDashboardPage() {
  const t = await getTranslations('admin');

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
              {t('usersCard')}
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t('usersCardDesc')}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('companiesCard')}
            </CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t('companiesCardDesc')}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('jobsCard')}
            </CardTitle>
            <Briefcase className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t('jobsCardDesc')}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              {t('systemCard')}
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t('systemCardDesc')}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
