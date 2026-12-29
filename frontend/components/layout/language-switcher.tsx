'use client';

import { Check, Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Nút chuyển đổi ngôn ngữ toàn cục (Tiếng Việt / English):
 * - Ghi cookie `NEXT_LOCALE` (path=/, max-age 1 năm, sameSite=lax) để giữ ngôn ngữ sau khi F5.
 * - Gọi `router.refresh()` để Server Components và next-intl nạp lại từ điển ngay lập tức.
 */
export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations('common');

  const handleSelectLocale = (nextLocale: 'vi' | 'en') => {
    if (nextLocale === locale) return;
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 px-2.5 text-xs font-medium"
            aria-label={t('language')}
          >
            <Globe className="h-3.5 w-3.5" />
            <span className="uppercase">{locale}</span>
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuItem
          onClick={() => handleSelectLocale('vi')}
          className="flex items-center justify-between"
        >
          <span>{t('vi')}</span>
          {locale === 'vi' && <Check className="h-3.5 w-3.5 text-primary" />}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleSelectLocale('en')}
          className="flex items-center justify-between"
        >
          <span>{t('en')}</span>
          {locale === 'en' && <Check className="h-3.5 w-3.5 text-primary" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
