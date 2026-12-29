'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2, LogOut, User as UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { RoleBadge } from '@/components/layout/role-badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ROLE_DASHBOARD_PATH, useChangePassword, useLogout } from '@/lib/hooks/use-auth';
import { useAuthStore } from '@/lib/stores/auth-store';
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '@/lib/validators/auth.schema';

/**
 * Menu người dùng trên Header: hiển thị avatar, email, role badge, link hồ sơ, dialog đổi mật khẩu và đăng xuất.
 */
export function UserMenu({ profileHref }: { profileHref?: string }) {
  const router = useRouter();
  const tNav = useTranslations('nav');
  const tAuth = useTranslations('auth');
  const tCommon = useTranslations('common');
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogout();
  const changePasswordMutation = useChangePassword();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      oldPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  if (!user) return null;

  const initials = user.email.slice(0, 2).toUpperCase();
  const targetProfile = profileHref ?? ROLE_DASHBOARD_PATH[user.role];

  const onChangePassword = (values: ChangePasswordFormValues) => {
    changePasswordMutation.mutate(values, {
      onSuccess: () => {
        reset();
        setPasswordDialogOpen(false);
      },
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm transition-colors hover:bg-muted focus:outline-none">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="hidden text-left md:block">
            <p className="max-w-[160px] truncate text-xs font-medium leading-none">
              {user.email}
            </p>
          </div>
          <RoleBadge role={user.role} className="hidden sm:inline-flex" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56">
          <div className="px-2 py-1.5">
            <p className="truncate text-xs font-medium">{user.email}</p>
            <div className="mt-1">
              <RoleBadge role={user.role} />
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => router.push(targetProfile)}>
            <UserIcon className="mr-2 h-4 w-4" />
            <span>{tNav('accountInfo')}</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPasswordDialogOpen(true)}>
            <KeyRound className="mr-2 h-4 w-4" />
            <span>{tNav('changePassword')}</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>{tNav('logout')}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tAuth('changePasswordTitle')}</DialogTitle>
            <DialogDescription>
              {tAuth('changePasswordDesc')}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSubmit(onChangePassword)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="oldPassword">{tAuth('oldPassword')}</Label>
              <Input
                id="oldPassword"
                type="password"
                {...register('oldPassword')}
              />
              {errors.oldPassword && (
                <p className="text-xs text-destructive">
                  {errors.oldPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newPassword">{tAuth('newPassword')}</Label>
              <Input
                id="newPassword"
                type="password"
                {...register('newPassword')}
              />
              {errors.newPassword && (
                <p className="text-xs text-destructive">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">
                {tAuth('confirmNewPassword')}
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-destructive">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPasswordDialogOpen(false)}
              >
                {tCommon('cancel')}
              </Button>
              <Button type="submit" disabled={changePasswordMutation.isPending}>
                {changePasswordMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {tAuth('savePassword')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
