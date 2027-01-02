'use client';

import { Loader2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { ROLE_DASHBOARD_PATH } from '@/lib/hooks/use-auth';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { ApiResponse, User } from '@/lib/types/api';

/**
 * Trang xử lý callback từ Google OAuth2:
 * 1. Đọc accessToken tạm từ URL query.
 * 2. Gọi POST /api/bff/auth/google-exchange để BFF xác thực token với /auth/me và trả { accessToken, user }.
 * 3. Lưu accessToken + user vào Zustand RAM, xóa token khỏi URL và chuyển hướng theo role.
 */
function GoogleCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations('auth');
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  // Chỉ lưu lỗi phát sinh bất đồng bộ từ API; lỗi query param được suy diễn trực tiếp trong render
  const [asyncError, setAsyncError] = useState<string | null>(null);
  const processedRef = useRef(false);

  const errorParam = searchParams.get('error');
  const accessToken = searchParams.get('accessToken');
  const errorMessage =
    errorParam ?? (!accessToken ? t('googleMissingToken') : asyncError);

  useEffect(() => {
    if (processedRef.current || errorParam || !accessToken) return;
    processedRef.current = true;

    const exchangeAndLogin = async () => {
      try {
        const res = await apiClient.post<
          ApiResponse<{ accessToken: string; user: User }>
        >('/auth/google-exchange', { accessToken });

        const { accessToken: verifiedToken, user } = res.data.data;

        setAccessToken(verifiedToken);
        setUser(user);
        setHydrated(true);

        // Xóa accessToken khỏi thanh địa chỉ trình duyệt trước khi chuyển sang dashboard
        router.replace(ROLE_DASHBOARD_PATH[user.role]);
      } catch (error) {
        setAsyncError(getErrorMessage(error));
      }
    };

    void exchangeAndLogin();
  }, [errorParam, accessToken, router, setAccessToken, setUser, setHydrated]);

  if (errorMessage) {
    return (
      <Card className="w-full max-w-md text-center shadow-lg">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <XCircle className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl font-bold">
            {t('googleCallbackFailed')}
          </CardTitle>
          <CardDescription>{errorMessage}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/login" className={buttonVariants({ className: 'w-full' })}>
            {t('goToLogin')}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md text-center shadow-lg">
      <CardHeader>
        <Loader2 className="mx-auto mb-2 h-8 w-8 animate-spin text-primary" />
        <CardTitle className="text-xl font-bold">
          {t('googleCallbackLoading')}
        </CardTitle>
        <CardDescription>
          {t('googleCallbackLoadingDesc')}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense
      fallback={
        <Card className="w-full max-w-md p-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        </Card>
      }
    >
      <GoogleCallbackContent />
    </Suspense>
  );
}
