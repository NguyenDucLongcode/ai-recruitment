'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ROLE_DASHBOARD_PATH } from '@/lib/hooks/use-auth';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { Role } from '@/lib/types/api';

/**
 * Component bảo vệ quyền truy cập theo vai trò ở tầng Client:
 * - Luôn render `{children}` để Next.js 16 Layout luôn giữ nguyên cây DOM (tránh lỗi Dropped segment).
 * - Sau khi `AuthHydrator` hoàn tất (`isHydrated = true`), nếu chưa đăng nhập sẽ chuyển về `/login`,
 *   nếu sai vai trò sẽ chuyển về dashboard đúng với vai trò hiện tại.
 */
export function RoleGate({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (!isHydrated) return;
    if (!user) {
      router.replace('/login');
    } else if (user.role !== role) {
      router.replace(ROLE_DASHBOARD_PATH[user.role]);
    }
  }, [isHydrated, user, role, router]);

  return <>{children}</>;
}
