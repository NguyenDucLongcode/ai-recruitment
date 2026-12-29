'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { useUnreadCount } from '@/lib/hooks/use-notification';

/**
 * Nút chuông thông báo trên Header: hiển thị số thông báo chưa đọc và điều hướng tới trang /notifications của role.
 */
export function NotificationBell({ href }: { href: string }) {
  const unreadCount = useUnreadCount();

  return (
    <Link
      href={href}
      aria-label="Thông báo"
      className={buttonVariants({
        variant: 'outline',
        size: 'icon',
        className: 'relative',
      })}
    >
      <Bell className="h-4 w-4" />
      {unreadCount > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
