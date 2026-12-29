'use client';

import {
  Bell,
  Briefcase,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Sparkles,
  User,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { RoleGate } from '@/components/auth/role-gate';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar, type SidebarNavItem } from '@/components/layout/app-sidebar';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Layout định khung giao diện cho vai trò CANDIDATE.
 * Luôn render `{children}` bọc trong `RoleGate` để tương thích Next.js 16 instant navigation.
 */
export default function CandidateLayout({ children }: { children: ReactNode }) {
  const tNav = useTranslations('nav');

  const navItems: SidebarNavItem[] = [
    { label: tNav('dashboard'), href: ROUTES.CANDIDATE.DASHBOARD, icon: LayoutDashboard, exact: true },
    { label: tNav('profile'), href: ROUTES.CANDIDATE.PROFILE, icon: User },
    { label: tNav('cvs'), href: ROUTES.CANDIDATE.CVS, icon: FileText },
    { label: tNav('jobs'), href: ROUTES.CANDIDATE.JOBS, icon: Briefcase },
    { label: tNav('applications'), href: ROUTES.CANDIDATE.APPLICATIONS, icon: ClipboardList },
    { label: tNav('aiCvAnalyzer'), href: ROUTES.CANDIDATE.AI_CV_ANALYZER, icon: Sparkles },
    { label: tNav('notifications'), href: ROUTES.CANDIDATE.NOTIFICATIONS, icon: Bell },
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar items={navItems} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          title={tNav('candidateArea')}
          navItems={navItems}
          notificationsHref={ROUTES.CANDIDATE.NOTIFICATIONS}
          profileHref={ROUTES.CANDIDATE.PROFILE}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <RoleGate role="CANDIDATE">{children}</RoleGate>
        </main>
      </div>
    </div>
  );
}
