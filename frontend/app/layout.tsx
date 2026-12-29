import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Suspense } from 'react';
import { AuthHydrator } from '@/components/auth/auth-hydrator';
import { IntlServerProvider } from '@/components/layout/intl-server-provider';
import { ThemeProvider } from '@/components/layout/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { QueryProvider } from '@/lib/client/query-client';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'AI Recruitment Platform',
  description:
    'Nền tảng tuyển dụng thông minh tích hợp AI phân tích CV, JD và gợi ý ứng viên phù hợp.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Suspense fallback={null}>
          <IntlServerProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <QueryProvider>
                <AuthHydrator />
                {children}
                <Toaster richColors position="top-right" />
              </QueryProvider>
            </ThemeProvider>
          </IntlServerProvider>
        </Suspense>
      </body>
    </html>
  );
}
