'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import type { Role } from '@/lib/types/api';
import { cn } from '@/lib/utils';

const ROLE_CLASS: Record<Role, string> = {
  CANDIDATE:
    'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  RECRUITER:
    'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
  ADMIN:
    'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

/** Hiển thị badge vai trò theo màu phân biệt và nhãn i18n (`status.role.*`). */
export function RoleBadge({
  role,
  className,
}: {
  role: Role;
  className?: string;
}) {
  const tRole = useTranslations('status.role');
  return (
    <Badge variant="outline" className={cn(ROLE_CLASS[role], className)}>
      {tRole(role)}
    </Badge>
  );
}
