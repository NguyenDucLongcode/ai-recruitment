'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getErrorMessage } from '@/lib/client/api-client';
import { useResendVerifyEmail, useVerifyEmail } from '@/lib/hooks/use-auth';
import { cn } from '@/lib/utils';
import {
  createVerifyEmailSchema,
  type VerifyEmailFormValues,
} from '@/lib/validators/auth.schema';

/**
 * Trang xác thực email độc lập (/verify-email):
 * - Đọc sẵn ?email= và ?code= (hoặc ?token=) từ URL nếu có.
 * - Cho phép nhập email + mã xác thực 6 số và gửi lại mã với bộ đếm ngược 60s.
 */
function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email') ?? '';
  const initialCode =
    searchParams.get('code') ?? searchParams.get('token') ?? '';

  const t = useTranslations('auth');
  const tVal = useTranslations('validation');
  const [countdown, setCountdown] = useState(0);

  const verifyMutation = useVerifyEmail();
  const resendMutation = useResendVerifyEmail();

  const schema = useMemo(
    () => createVerifyEmailSchema((key) => tVal(key)),
    [tVal],
  );

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: initialEmail,
      code: initialCode.replace(/\D/g, '').slice(0, 6),
    },
  });

  // Dùng useWatch thay cho watch() để tương thích React Compiler (tránh react-hooks/incompatible-library)
  const emailValue = useWatch({ control, name: 'email' });

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const onSubmit = (values: VerifyEmailFormValues) => {
    verifyMutation.mutate(values, {
      onSuccess: () => {
        toast.success(t('verifySuccess'));
      },
    });
  };

  const handleResend = () => {
    if (!emailValue || countdown > 0 || resendMutation.isPending) return;
    resendMutation.mutate(emailValue, {
      onSuccess: () => setCountdown(60),
    });
  };

  if (verifyMutation.isSuccess) {
    return (
      <Card className="w-full max-w-md rounded-2xl border-border/80 text-center shadow-xl">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl font-bold">
            {t('verifyPageSuccessTitle')}
          </CardTitle>
          <CardDescription>{t('verifyPageSuccessDesc')}</CardDescription>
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
    <Card className="w-full max-w-md rounded-2xl border-border/80 shadow-xl">
      <CardHeader className="space-y-1 text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MailCheck className="h-6 w-6" />
        </div>
        <CardTitle className="text-2xl font-bold">
          {t('verifyPageTitle')}
        </CardTitle>
        <CardDescription>{t('verifyPageDesc')}</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {verifyMutation.isError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {getErrorMessage(verifyMutation.error)}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="verify-email">{t('email')}</Label>
            <Input
              id="verify-email"
              type="email"
              placeholder={t('emailPlaceholder')}
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="verify-page-code">{t('verifyCodeLabel')}</Label>
            <Input
              id="verify-page-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder={t('verifyCodePlaceholder')}
              className="h-12 text-center font-mono text-2xl tracking-[0.5em]"
              {...register('code', {
                onChange: (e) => {
                  const digits = String(e.target.value)
                    .replace(/\D/g, '')
                    .slice(0, 6);
                  setValue('code', digits);
                },
              })}
            />
            {errors.code && (
              <p className="text-xs text-destructive">{errors.code.message}</p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={verifyMutation.isPending}
          >
            {verifyMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('verifyOnlyBtn')}
          </Button>

          <div className="flex items-center justify-between pt-1 text-sm">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResend}
              disabled={!emailValue || countdown > 0 || resendMutation.isPending}
              className="gap-1.5 px-2 text-primary"
            >
              <RefreshCw
                className={cn(
                  'h-3.5 w-3.5',
                  resendMutation.isPending && 'animate-spin',
                )}
              />
              {countdown > 0
                ? t('resendCountdown', { seconds: countdown })
                : t('resendCodeBtn')}
            </Button>

            <Link
              href="/login"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {t('goToLogin')}
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <Card className="w-full max-w-md p-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        </Card>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
