'use client';

import { Menu, PanelLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { SidebarNavItem } from '@/components/layout/app-sidebar';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { NotificationBell } from '@/components/layout/notification-bell';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useUiStore } from '@/lib/stores/ui-store';
import { cn } from '@/lib/utils';

/**
 * Header dùng chung cho khu vực đã đăng nhập:
 * Gồm nút thu gọn sidebar (desktop) / drawer menu (mobile), tiêu đề trang, NotificationBell, ThemeToggle và UserMenu.
 */
export function AppHeader({
  title,
  navItems,
  notificationsHref,
  profileHref,
}: {
  title: string;
  navItems: SidebarNavItem[];
  notificationsHref: string;
  profileHref?: string;
}) {
  const pathname = usePathname();
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const [mobileOpen, setMobileOpen] = useState(false);
  const tCommon = useTranslations('common');

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        {/* Nút mở drawer menu trên thiết bị di động */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger
            aria-label={tCommon('openMenu')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-muted lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <SheetHeader className="border-b border-border px-4 py-4 text-left">
              <SheetTitle>{tCommon('appName')}</SheetTitle>
            </SheetHeader>
            <nav className="space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground/80 hover:bg-muted',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </SheetContent>
        </Sheet>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          aria-label={tCommon('toggleSidebar')}
          className="hidden lg:inline-flex"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        <h1 className="text-base font-semibold sm:text-lg">{title}</h1>
      </div>

      <div className="flex items-center gap-2.5">
        <NotificationBell href={notificationsHref} />
        <LanguageSwitcher />
        <ThemeToggle />
        <UserMenu profileHref={profileHref} />
      </div>
    </header>
  );
}
