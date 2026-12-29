'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { ApiResponse } from '@/lib/types/api';
import type { NotificationItem } from '@/lib/types/notification';

interface PaginatedNotifications {
  items: NotificationItem[];
  meta: {
    total: number;
    unreadCount: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/** Lấy danh sách thông báo của người dùng hiện tại (key: notification.list). */
export function useNotifications(page = 1, limit = 20) {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: queryKeys.notification.list({ page, limit }),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedNotifications>>(
        '/notifications',
        { params: { page, limit } },
      );
      return res.data.data;
    },
    enabled: Boolean(user),
  });
}

/** Lấy số lượng thông báo chưa đọc để hiển thị badge trên chuông header. */
export function useUnreadCount() {
  const { data } = useNotifications(1, 5);
  return data?.meta.unreadCount ?? 0;
}

/** Đánh dấu một thông báo là đã đọc và invalidate notification.all. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<NotificationItem>>(
        `/notifications/${id}/read`,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notification.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Đánh dấu toàn bộ thông báo của user là đã đọc và invalidate notification.all. */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  const t = useTranslations('notification');
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.put<ApiResponse<{ updatedCount: number }>>(
        '/notifications/read-all',
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notification.all });
      toast.success(t('markAllRead'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
