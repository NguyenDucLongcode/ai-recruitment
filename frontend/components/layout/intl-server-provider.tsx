import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

/**
 * Server Component đọc locale & messages từ cookie `NEXT_LOCALE` (i18n/request.ts).
 * Được bọc bởi <Suspense> trong RootLayout để tương thích với `cacheComponents: true` của Next.js 16.
 */
export async function IntlServerProvider({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}
