'use client';

import {
  ArrowRight,
  Briefcase,
  FileSearch,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button, buttonVariants } from '@/components/ui/button';
import { ROLE_DASHBOARD_PATH, useLogout } from '@/lib/hooks/use-auth';
import { useAuthStore } from '@/lib/stores/auth-store';

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogout();
  const t = useTranslations('landing');
  const tNav = useTranslations('nav');
  const tCommon = useTranslations('common');

  const initials = user?.email ? user.email.slice(0, 2).toUpperCase() : 'AI';

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>{tCommon('appName')}</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <ThemeToggle />
            {user ? (
              <>
                <Link
                  href={ROLE_DASHBOARD_PATH[user.role]}
                  className={buttonVariants({
                    variant: 'ghost',
                    className: 'gap-2',
                  })}
                >
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline">{tCommon('dashboard')}</span>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                >
                  <LogOut className="mr-1.5 h-4 w-4" />
                  {tNav('logout')}
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: 'ghost' })}
                >
                  {tNav('login')}
                </Link>
                <Link href="/register" className={buttonVariants()}>
                  {tNav('register')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto flex max-w-5xl flex-col items-center px-4 py-20 text-center sm:px-6 sm:py-28">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-accent px-3.5 py-1 text-xs font-medium text-accent-foreground">
            <Sparkles className="h-3.5 w-3.5" />
            {t('badge')}
          </span>

          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
            {t('heroTitlePrefix')}{' '}
            <span className="text-primary">{t('heroCandidate')}</span>{' '}
            {t('heroMiddle')}{' '}
            <span className="text-primary">{t('heroOpportunity')}</span>{' '}
            {t('heroSuffix')}
          </h1>

          <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            {t('heroDescription')}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={user ? ROLE_DASHBOARD_PATH[user.role] : '/register'}
              className={buttonVariants({ size: 'lg' })}
            >
              {user ? t('goToDashboard') : t('getStarted')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/jobs"
              className={buttonVariants({ size: 'lg', variant: 'outline' })}
            >
              {t('exploreJobs')}
            </Link>
          </div>

          <div className="mt-16 grid w-full gap-6 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
              <FileSearch className="h-6 w-6 text-primary" />
              <h2 className="mt-3 font-semibold">{t('feature1Title')}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {t('feature1Desc')}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
              <Sparkles className="h-6 w-6 text-primary" />
              <h2 className="mt-3 font-semibold">{t('feature2Title')}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {t('feature2Desc')}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
              <Briefcase className="h-6 w-6 text-primary" />
              <h2 className="mt-3 font-semibold">{t('feature3Title')}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {t('feature3Desc')}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
