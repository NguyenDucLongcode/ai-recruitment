import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

export const LOCALE_COOKIE = 'NEXT_LOCALE';
export const SUPPORTED_LOCALES = ['vi', 'en'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = 'vi';

/**
 * Cấu hình next-intl phía Server (cookie-based, không đổi URL):
 * - Đọc ngôn ngữ từ cookie `NEXT_LOCALE`, mặc định là `'vi'`.
 * - Nạp file từ điển `messages/{locale}.json` tương ứng cho Server & Client Components.
 */
export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale: AppLocale =
    cookieLocale && SUPPORTED_LOCALES.includes(cookieLocale as AppLocale)
      ? (cookieLocale as AppLocale)
      : DEFAULT_LOCALE;

  const messages = (await import(`../messages/${locale}.json`)).default;

  return {
    locale,
    messages,
  };
});
