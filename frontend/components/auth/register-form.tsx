'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Briefcase,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { GoogleButton } from '@/components/auth/google-button';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { getErrorMessage } from '@/lib/client/api-client';
import {
  useLogin,
  useRegister,
  useResendVerifyEmail,
  useVerifyEmail,
} from '@/lib/hooks/use-auth';
import { cn } from '@/lib/utils';
import {
  createRegisterSchema,
  type RegisterFormValues,
} from '@/lib/validators/auth.schema';

/**
 * Đánh giá nhanh độ mạnh mật khẩu (0-3) để hiển thị thanh trực quan cho người dùng.
 */
function getPasswordStrength(password: string): 0 | 1 | 2 | 3 {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (password.length >= 10 && /[^A-Za-z0-9]/.test(password)) score += 1;
  return score as 0 | 1 | 2 | 3;
}

/**
 * Form đăng ký hiện đại gồm 2 bước ngay trong cùng một Card:
 * - Bước 1: Chọn vai trò (2 card có icon + mô tả), nhập email, mật khẩu (kèm hiện/ẩn + thanh độ mạnh).
 * - Bước 2: Sau khi đăng ký thành công, chuyển sang màn nhập mã xác thực 6 số + gửi lại mã (đếm ngược 60s).
 *   Khi xác thực thành công, tự động đăng nhập bằng email/mật khẩu vừa tạo và điều hướng về dashboard.
 */
export function RegisterForm() {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registeredCreds, setRegisteredCreds] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  const registerMutation = useRegister();
  const verifyMutation = useVerifyEmail();
  const resendMutation = useResendVerifyEmail();
  const loginMutation = useLogin();

  const registerSchema = useMemo(
    () => createRegisterSchema((key) => tVal(key)),
    [tVal],
  );

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      password: '',
      confirmPassword: '',
      role: 'CANDIDATE',
    },
  });

  // Dùng useWatch thay cho watch() để tương thích React Compiler (react-hooks/incompatible-library)
  const selectedRole = useWatch({ control, name: 'role' });
  const passwordValue = useWatch({ control, name: 'password' });
  const strength = getPasswordStrength(passwordValue);

  // Bộ đếm ngược 60 giây cho nút gửi lại mã xác thực
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const onSubmit = (values: RegisterFormValues) => {
    registerMutation.mutate(values, {
      onSuccess: () => {
        setRegisteredCreds({ email: values.email, password: values.password });
        setCountdown(60);
        setCode('');
        setCodeError(null);
      },
    });
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeredCreds) return;

    if (!/^\d{6}$/.test(code)) {
      setCodeError(tVal('code6Digits'));
      return;
    }

    setCodeError(null);
    verifyMutation.mutate(
      { email: registeredCreds.email, code },
      {
        onSuccess: () => {
          toast.success(t('verifySuccessLogin'));
          // Tự động đăng nhập ngay bằng email/password vừa đăng ký để người dùng vào thẳng dashboard
          loginMutation.mutate({
            email: registeredCreds.email,
            password: registeredCreds.password,
          });
        },
        onError: (err) => {
          setCodeError(getErrorMessage(err));
        },
      },
    );
  };

  const handleResend = () => {
    if (!registeredCreds || countdown > 0 || resendMutation.isPending) return;
    resendMutation.mutate(registeredCreds.email, {
      onSuccess: () => setCountdown(60),
    });
  };

  // Bước 2: Nhập mã xác thực 6 số ngay trong cùng card
  if (registeredCreds) {
    return (
      <Card className="w-full max-w-md rounded-2xl border-border/80 shadow-xl">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl font-bold">
            {t('verifyStepTitle')}
          </CardTitle>
          <CardDescription>
            {t('verifyStepDesc', { email: registeredCreds.email })}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="verify-code">{t('verifyCodeLabel')}</Label>
              <Input
                id="verify-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setCode(digits);
                  if (codeError) setCodeError(null);
                }}
                placeholder={t('verifyCodePlaceholder')}
                className="h-12 text-center font-mono text-2xl tracking-[0.5em]"
              />
              {codeError && (
                <p className="text-xs font-medium text-destructive">
                  {codeError}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={verifyMutation.isPending || loginMutation.isPending}
            >
              {(verifyMutation.isPending || loginMutation.isPending) && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('verifyBtn')}
            </Button>

            <div className="flex items-center justify-between pt-1 text-sm">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResend}
                disabled={countdown > 0 || resendMutation.isPending}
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

  return (
    <Card className="w-full max-w-md rounded-2xl border-border/80 shadow-xl">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-bold">
          {t('registerTitle')}
        </CardTitle>
        <CardDescription>{t('registerSubtitle')}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {registerMutation.isError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {getErrorMessage(registerMutation.error)}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>{t('roleLabel')}</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('role', 'CANDIDATE')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all',
                  selectedRole === 'CANDIDATE'
                    ? 'border-primary bg-primary/10 text-primary shadow-xs'
                    : 'border-border hover:bg-muted/60',
                )}
              >
                <UserCheck className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  {t('roleCandidate')}
                </span>
                <span className="text-[11px] leading-snug text-muted-foreground">
                  {t('roleCandidateDesc')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setValue('role', 'RECRUITER')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all',
                  selectedRole === 'RECRUITER'
                    ? 'border-primary bg-primary/10 text-primary shadow-xs'
                    : 'border-border hover:bg-muted/60',
                )}
              >
                <Briefcase className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  {t('roleRecruiter')}
                </span>
                <span className="text-[11px] leading-snug text-muted-foreground">
                  {t('roleRecruiterDesc')}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">{t('email')}</Label>
            <Input
              id="email"
              type="email"
              placeholder={t('emailPlaceholder')}
              autoComplete="email"
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">{t('password')}</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="new-password"
                className="pr-10"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={
                  showPassword ? t('hidePassword') : t('showPassword')
                }
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Thanh hiển thị độ mạnh mật khẩu */}
            {passwordValue && (
              <div className="space-y-1">
                <div className="grid grid-cols-3 gap-1.5">
                  <div
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      strength >= 1 ? 'bg-destructive' : 'bg-muted',
                      strength >= 2 && 'bg-amber-500',
                      strength === 3 && 'bg-emerald-500',
                    )}
                  />
                  <div
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      strength >= 2 ? 'bg-amber-500' : 'bg-muted',
                      strength === 3 && 'bg-emerald-500',
                    )}
                  />
                  <div
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      strength === 3 ? 'bg-emerald-500' : 'bg-muted',
                    )}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('passwordStrengthLabel')}:{' '}
                  <span className="font-medium text-foreground">
                    {strength <= 1
                      ? t('strengthWeak')
                      : strength === 2
                        ? t('strengthMedium')
                        : t('strengthStrong')}
                  </span>
                </p>
              </div>
            )}

            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">{t('confirmPassword')}</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="new-password"
                className="pr-10"
                {...register('confirmPassword')}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={
                  showConfirmPassword ? t('hidePassword') : t('showPassword')
                }
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={registerMutation.isPending}
          >
            {registerMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('registerBtn')}
          </Button>
        </form>

        <div className="relative flex items-center py-1">
          <Separator className="flex-1" />
          <span className="px-3 text-xs uppercase text-muted-foreground">
            {tCommon('or')}
          </span>
          <Separator className="flex-1" />
        </div>

        <GoogleButton />
      </CardContent>

      <CardFooter className="justify-center text-sm text-muted-foreground">
        {t('hasAccount')}{' '}
        <Link
          href="/login"
          className="ml-1 font-medium text-primary hover:underline"
        >
          {t('loginNow')}
        </Link>
      </CardFooter>
    </Card>
  );
}
