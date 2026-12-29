'use client';

import {
  Bell,
  Briefcase,
  Building2,
  LayoutDashboard,
  Sparkles,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { RoleGate } from '@/components/auth/role-gate';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar, type SidebarNavItem } from '@/components/layout/app-sidebar';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Layout định khung giao diện cho vai trò RECRUITER.
 * Luôn render `{children}` bọc trong `RoleGate` để tương thích Next.js 16 instant navigation.
 */
export default function RecruiterLayout({ children }: { children: ReactNode }) {
  const tNav = useTranslations('nav');

  const navItems: SidebarNavItem[] = [
    { label: tNav('dashboard'), href: ROUTES.RECRUITER.DASHBOARD, icon: LayoutDashboard, exact: true },
    { label: tNav('company'), href: ROUTES.RECRUITER.COMPANY, icon: Building2 },
    { label: tNav('recruiterJobs'), href: ROUTES.RECRUITER.JOBS, icon: Briefcase },
    { label: tNav('candidates'), href: ROUTES.RECRUITER.APPLICATIONS, icon: Users },
    { label: tNav('aiMatching'), href: ROUTES.RECRUITER.AI_MATCHING, icon: Sparkles },
    { label: tNav('notifications'), href: ROUTES.RECRUITER.NOTIFICATIONS, icon: Bell },
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar items={navItems} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          title={tNav('recruiterArea')}
          navItems={navItems}
          notificationsHref={ROUTES.RECRUITER.NOTIFICATIONS}
          profileHref={ROUTES.RECRUITER.COMPANY}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <RoleGate role="RECRUITER">{children}</RoleGate>
        </main>
      </div>
    </div>
  );
}
