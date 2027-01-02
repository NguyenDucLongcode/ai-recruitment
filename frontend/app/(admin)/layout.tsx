'use client';

import {
  Bell,
  Briefcase,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { RoleGate } from '@/components/auth/role-gate';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar, type SidebarNavItem } from '@/components/layout/app-sidebar';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Layout định khung giao diện cho vai trò ADMIN.
 * Luôn render `{children}` bọc trong `RoleGate` để tương thích Next.js 16 instant navigation.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const tNav = useTranslations('nav');

  const navItems: SidebarNavItem[] = [
    { label: tNav('dashboard'), href: ROUTES.ADMIN.DASHBOARD, icon: LayoutDashboard, exact: true },
    { label: tNav('users'), href: ROUTES.ADMIN.USERS, icon: Users },
    { label: tNav('companies'), href: ROUTES.ADMIN.COMPANIES, icon: Building2 },
    { label: tNav('adminJobs'), href: ROUTES.ADMIN.JOBS, icon: Briefcase },
    { label: tNav('adminApplications'), href: ROUTES.ADMIN.APPLICATIONS, icon: ClipboardList },
    { label: tNav('notifications'), href: ROUTES.ADMIN.NOTIFICATIONS, icon: Bell },
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar items={navItems} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          title={tNav('adminArea')}
          navItems={navItems}
          notificationsHref={ROUTES.ADMIN.NOTIFICATIONS}
          profileHref={ROUTES.ADMIN.DASHBOARD}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <RoleGate role="ADMIN">{children}</RoleGate>
        </main>
      </div>
    </div>
  );
}
