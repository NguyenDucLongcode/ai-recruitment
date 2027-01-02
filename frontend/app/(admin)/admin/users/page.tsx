'use client';

import { Lock, Search, Unlock } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { RoleBadge } from '@/components/layout/role-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  useAdminUserDetail,
  useAdminUsers,
  useLockUser,
  useUnlockUser,
} from '@/lib/hooks/use-admin';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { AdminUserItem } from '@/lib/types/admin';
import type { Role, UserStatus } from '@/lib/types/api';
import { formatDate } from '@/lib/utils/format';

/**
 * Trang Quản lý người dùng (/admin/users):
 * - Lọc theo role, status, tìm kiếm email (debounce 350ms), phân trang.
 * - Khóa / Mở khóa tài khoản có confirm dialog; disable nút Khóa nếu là chính admin đang đăng nhập.
 * - Bấm vào email mở dialog chi tiết tài khoản (an toàn, không chứa passwordHash/refreshTokens).
 */
function AdminUsersContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations('admin');
  const tUserStatus = useTranslations('status.user');
  const tRole = useTranslations('status.role');
  const tCommon = useTranslations('common');

  const currentUser = useAuthStore((s) => s.user);

  // Đọc trực tiếp bộ lọc từ URL query string làm nguồn chân lý duy nhất (F5 / Back / Share link đều giữ đúng filter)
  const rawRole = searchParams.get('role');
  const rawStatus = searchParams.get('status');
  const role: Role | '' =
    rawRole === 'CANDIDATE' || rawRole === 'RECRUITER' || rawRole === 'ADMIN'
      ? rawRole
      : '';
  const status: UserStatus | '' =
    rawStatus === 'ACTIVE' || rawStatus === 'LOCKED' ? rawStatus : '';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(1);

  // Cập nhật URL query khi user thay đổi dropdown lọc để giữ đồng bộ khi reload hoặc chia sẻ link
  const updateQueryParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    user: AdminUserItem;
    type: 'lock' | 'unlock';
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading } = useAdminUsers({
    role,
    status,
    keyword: debouncedKeyword,
    page,
    limit: 10,
  });

  const { data: userDetail, isLoading: loadingDetail } =
    useAdminUserDetail(selectedUserId);
  const lockUser = useLockUser();
  const unlockUser = useUnlockUser();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('usersPageTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('usersPageSubtitle')}
        </p>
      </div>

      {/* Bộ lọc */}
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t('searchEmailPlaceholder')}
              className="pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={role}
            onChange={(e) => {
              updateQueryParams({ role: e.target.value || undefined });
              setPage(1);
            }}
          >
            <option value="">{t('allRoles')}</option>
            <option value="CANDIDATE">{tRole('CANDIDATE')}</option>
            <option value="RECRUITER">{tRole('RECRUITER')}</option>
            <option value="ADMIN">{tRole('ADMIN')}</option>
          </select>

          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={status}
            onChange={(e) => {
              updateQueryParams({ status: e.target.value || undefined });
              setPage(1);
            }}
          >
            <option value="">{t('allStatuses')}</option>
            <option value="ACTIVE">{tUserStatus('ACTIVE')}</option>
            <option value="LOCKED">{tUserStatus('LOCKED')}</option>
          </select>
        </CardContent>
      </Card>

      {/* Bảng danh sách */}
      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t('noUsers')}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>{t('emailVerified')}</TableHead>
                  <TableHead>{t('createdAt')}</TableHead>
                  <TableHead className="text-right">{t('actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(u.id)}
                          className="font-medium text-primary hover:underline"
                        >
                          {u.email}
                        </button>
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={u.role} />
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            u.status === 'ACTIVE' ? 'secondary' : 'destructive'
                          }
                        >
                          {tUserStatus(u.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {u.emailVerified
                            ? t('emailVerified')
                            : t('emailUnverified')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(u.createdAt, locale)}
                      </TableCell>
                      <TableCell className="text-right">
                        {u.status === 'ACTIVE' ? (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isSelf}
                            onClick={() =>
                              setConfirmAction({ user: u, type: 'lock' })
                            }
                            className="gap-1"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            {t('lockBtn')}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setConfirmAction({ user: u, type: 'unlock' })
                            }
                            className="gap-1"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            {t('unlockBtn')}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {data && data.meta.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {tCommon('prevPage')}
              </Button>
              <span className="text-sm text-muted-foreground">
                {tCommon('pageOf', {
                  page: data.meta.page,
                  total: data.meta.totalPages,
                })}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {tCommon('nextPage')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Confirm Khóa / Mở khóa */}
      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.type === 'lock'
                ? t('confirmLockUserTitle')
                : t('confirmUnlockUserTitle')}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.type === 'lock'
                ? t('confirmLockUserDesc', {
                    email: confirmAction.user.email,
                  })
                : t('confirmUnlockUserDesc', {
                    email: confirmAction?.user.email ?? '',
                  })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant={
                confirmAction?.type === 'lock' ? 'destructive' : 'default'
              }
              disabled={lockUser.isPending || unlockUser.isPending}
              onClick={() => {
                if (!confirmAction) return;
                if (confirmAction.type === 'lock') {
                  lockUser.mutate(confirmAction.user.id, {
                    onSuccess: () => setConfirmAction(null),
                  });
                } else {
                  unlockUser.mutate(confirmAction.user.id, {
                    onSuccess: () => setConfirmAction(null),
                  });
                }
              }}
            >
              {confirmAction?.type === 'lock' ? t('lockBtn') : t('unlockBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog chi tiết tài khoản */}
      <Dialog
        open={Boolean(selectedUserId)}
        onOpenChange={(open) => !open && setSelectedUserId(null)}
      >
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>{t('userDetailTitle')}</DialogTitle>
          </DialogHeader>
          {loadingDetail ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            userDetail && (
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{userDetail.email}</span>
                  <RoleBadge role={userDetail.role} />
                  <Badge
                    variant={
                      userDetail.status === 'ACTIVE'
                        ? 'secondary'
                        : 'destructive'
                    }
                  >
                    {tUserStatus(userDetail.status)}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('createdAt')}: {formatDate(userDetail.createdAt, locale)}
                </p>
                {userDetail.candidateProfile && (
                  <div className="rounded-lg border border-border p-3 text-xs space-y-1">
                    <p className="font-semibold">
                      {userDetail.candidateProfile.fullName ?? '—'}
                    </p>
                    <p>{userDetail.candidateProfile.title ?? '—'}</p>
                    <p>{userDetail.candidateProfile.phone ?? '—'}</p>
                  </div>
                )}
                {userDetail.recruiter?.company && (
                  <div className="rounded-lg border border-border p-3 text-xs">
                    <p className="font-semibold">
                      {userDetail.recruiter.company.name}
                    </p>
                  </div>
                )}
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Bọc Suspense để hỗ trợ đọc query string (`useSearchParams`) tương thích Next.js 16. */
export default function AdminUsersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AdminUsersContent />
    </Suspense>
  );
}
