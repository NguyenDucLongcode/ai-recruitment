'use client';

import { ArrowLeft, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { ROLE_DASHBOARD_PATH } from '@/lib/hooks/use-auth';
import { useAuthStore } from '@/lib/stores/auth-store';

/**
 * Layout dùng chung cho các trang xác thực (/login, /register, /forgot-password, /reset-password, /verify-email).
 * - Giao diện nền gradient hiện đại, có LanguageSwitcher & ThemeToggle ở góc trên bên phải.
 * - Khi đã đăng nhập (user có trong Zustand RAM sau khi AuthHydrator chạy xong), tự động điều hướng về dashboard đúng role.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const tCommon = useTranslations('common');
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (isHydrated && user && !pathname.startsWith('/auth/callback')) {
      router.replace(ROLE_DASHBOARD_PATH[user.role]);
    }
  }, [isHydrated, user, pathname, router]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-background via-background to-primary/5 px-4 py-12">
      {/* Hiệu ứng nền trang trí nhẹ */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="absolute left-4 top-4 sm:left-6 sm:top-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{tCommon('home')}</span>
        </Link>
      </div>

      <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <Link
        href="/"
        className="relative z-10 mb-6 flex items-center gap-2.5 text-xl font-bold tracking-tight"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
          <Sparkles className="h-5 w-5" />
        </span>
        <span>{tCommon('appName')}</span>
      </Link>

      <div className="relative z-10 flex w-full justify-center">{children}</div>
    </div>
  );
}
