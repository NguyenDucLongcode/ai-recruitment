'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { ApiResponse } from '@/lib/types/api';
import type { Application, ApplicationStatus } from '@/lib/types/application';

interface PaginatedApplications {
  items: Application[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface MyApplicationMapItem {
  applicationId: string;
  status: ApplicationStatus;
  cvId: string;
  createdAt: string;
}

export type ApplyActionState =
  | { state: 'CAN_APPLY' }
  | { state: 'APPLIED'; status: ApplicationStatus; applicationId: string }
  | { state: 'CAN_REAPPLY'; applicationId: string };

/**
 * Hàm xác định trạng thái nút hành động ứng tuyển dùng chung cho mọi nơi
 * (card danh sách job, trang chi tiết job, card gợi ý việc làm).
 */
export function getApplyActionState(
  application?: MyApplicationMapItem | null,
): ApplyActionState {
  if (!application) {
    return { state: 'CAN_APPLY' };
  }
  if (application.status === 'WITHDRAWN') {
    return { state: 'CAN_REAPPLY', applicationId: application.applicationId };
  }
  return {
    state: 'APPLIED',
    status: application.status,
    applicationId: application.applicationId,
  };
}

/** Lấy danh sách đơn ứng tuyển của Candidate hiện tại (key: application.my). */
export function useMyApplications(params?: {
  status?: ApplicationStatus | '';
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, unknown> = {
    page: params?.page ?? 1,
    limit: params?.limit ?? 10,
  };
  if (params?.status) {
    cleanParams.status = params.status;
  }

  return useQuery({
    queryKey: queryKeys.application.my(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedApplications>>(
        '/applications/my',
        { params: cleanParams },
      );
      return res.data.data;
    },
  });
}

/**
 * Nguồn dữ liệu trạng thái ứng tuyển dùng chung cho toàn bộ khu vực Candidate:
 * - Tải danh sách ứng tuyển của candidate (lấy đủ các trang nếu totalPages > 1) để dựng Map<jobId, MyApplicationMapItem>.
 * - Nếu 1 job có nhiều bản ghi, ưu tiên giữ bản ghi khác WITHDRAWN hoặc bản ghi mới nhất.
 * - staleTime 30s và luôn được invalidate ngay sau mọi mutation ứng tuyển / rút đơn.
 */
export function useMyApplicationsMap() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  return useQuery({
    queryKey: queryKeys.application.myMap(),
    queryFn: async () => {
      const firstRes = await apiClient.get<ApiResponse<PaginatedApplications>>(
        '/applications/my',
        { params: { page: 1, limit: 50 } },
      );
      const firstData = firstRes.data.data;
      const allItems = [...firstData.items];

      // Backend ApplicationFilterDto giới hạn @Max(50), nên nếu có nhiều trang sẽ tải tiếp các trang 2..totalPages
      if (firstData.meta.totalPages > 1) {
        const restPages = Array.from(
          { length: firstData.meta.totalPages - 1 },
          (_, i) => i + 2,
        );
        const responses = await Promise.all(
          restPages.map((p) =>
            apiClient.get<ApiResponse<PaginatedApplications>>(
              '/applications/my',
              { params: { page: p, limit: 50 } },
            ),
          ),
        );
        for (const r of responses) {
          allItems.push(...r.data.data.items);
        }
      }

      const map = new Map<string, MyApplicationMapItem>();
      for (const app of allItems) {
        const existing = map.get(app.jobId);
        if (!existing) {
          map.set(app.jobId, {
            applicationId: app.id,
            status: app.status,
            cvId: app.cvId,
            createdAt: app.createdAt,
          });
          continue;
        }
        // Ưu tiên bản ghi chưa rút đơn (khác WITHDRAWN), nếu cùng nhóm thì lấy bản ghi mới hơn
        const preferNew =
          (existing.status === 'WITHDRAWN' && app.status !== 'WITHDRAWN') ||
          (existing.status === app.status &&
            app.createdAt > existing.createdAt);
        if (preferNew) {
          map.set(app.jobId, {
            applicationId: app.id,
            status: app.status,
            cvId: app.cvId,
            createdAt: app.createdAt,
          });
        }
      }

      return map;
    },
    enabled: Boolean(user?.role === 'CANDIDATE' && accessToken),
    staleTime: 30_000,
  });
}

/**
 * Đọc trạng thái ứng tuyển hiện tại của Candidate cho một job từ `useMyApplicationsMap()`
 * (không gọi API riêng nếu map đã có).
 */
export function useMyApplicationForJob(jobId?: string) {
  const { data: map } = useMyApplicationsMap();
  if (!jobId || !map) return null;
  return map.get(jobId) ?? null;
}

/** Lấy chi tiết một đơn ứng tuyển của Candidate kèm lịch sử trạng thái (key: application.myDetail(id)). */
export function useMyApplicationDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.application.myDetail(id),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Application>>(
        `/applications/my/${id}`,
      );
      return res.data.data;
    },
    enabled: Boolean(id),
  });
}

/**
 * Nộp đơn ứng tuyển vào công việc (hoặc ứng tuyển lại khi đơn cũ đang WITHDRAWN);
 * Invalidate application.myMap, application.all, job detail và ai.all để đồng bộ trạng thái nút ở mọi nơi.
 * Nếu gặp lỗi 409 (ứng tuyển trùng do race condition), cũng invalidate myMap để UI tự đồng bộ lại.
 */
export function useCreateApplication() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async (payload: {
      jobId: string;
      cvId: string;
      coverLetter?: string;
    }) => {
      const res = await apiClient.post<ApiResponse<Application>>(
        '/applications',
        payload,
      );
      return res.data.data;
    },
    onSuccess: async (_, payload) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.application.myMap() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.application.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.job.detail(payload.jobId),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ai.all }),
      ]);
      // Chủ động refetch myMap đang active để card và trang chi tiết job đổi badge ngay lập tức
      await queryClient.refetchQueries({
        queryKey: queryKeys.application.myMap(),
        type: 'active',
      });
      toast.success(t('appliedSuccess'));
    },
    onError: (err) => {
      const status = axios.isAxiosError(err)
        ? err.response?.status
        : (err as Error & { statusCode?: number }).statusCode;
      if (status === 409) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.application.myMap(),
        });
      }
      toast.error(getErrorMessage(err));
    },
  });
}

/**
 * Rút đơn ứng tuyển (chỉ hợp lệ khi SUBMITTED hoặc REVIEWING);
 * Invalidate application.myMap, application.all, application.myDetail và ai.all
 * để card danh sách job và trang chi tiết job đổi ngay sang "Ứng tuyển lại".
 */
export function useWithdrawApplication() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post<ApiResponse<Application>>(
        `/applications/${id}/withdraw`,
      );
      return res.data.data;
    },
    onSuccess: async (_, id) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.application.myMap() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.application.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.application.myDetail(id),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ai.all }),
      ]);
      await queryClient.refetchQueries({
        queryKey: queryKeys.application.myMap(),
        type: 'active',
      });
      toast.success(t('withdrawnSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Recruiter Application Hooks ====================

/** Lấy danh sách đơn ứng tuyển của một tin tuyển dụng (dành cho Recruiter). */
export function useApplicationsByJob(
  jobId: string,
  params?: { status?: ApplicationStatus | ''; page?: number; limit?: number },
) {
  const cleanParams: Record<string, unknown> = {
    page: params?.page ?? 1,
    limit: params?.limit ?? 20,
  };
  if (params?.status) {
    cleanParams.status = params.status;
  }

  return useQuery({
    queryKey: queryKeys.application.byJob(jobId, cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedApplications>>(
        `/applications/job/${jobId}`,
        { params: cleanParams },
      );
      return res.data.data;
    },
    enabled: Boolean(jobId),
  });
}

/** Lấy chi tiết đơn ứng tuyển dành cho Recruiter (kèm profile ứng viên, CV, lịch sử, ghi chú, phỏng vấn). */
export function useRecruiterApplicationDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.application.detail(id),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Application>>(
        `/applications/${id}`,
      );
      return res.data.data;
    },
    enabled: Boolean(id),
  });
}

/** Đổi trạng thái đơn ứng tuyển (Recruiter): ghi ApplicationStatusHistory và thông báo cho Candidate. */
export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async ({
      id,
      status,
      note,
    }: {
      id: string;
      status: ApplicationStatus;
      note?: string;
    }) => {
      const res = await apiClient.put<ApiResponse<Application>>(
        `/applications/${id}/status`,
        { status, note: note || undefined },
      );
      return res.data.data;
    },
    onSuccess: (app, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.application.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.detail(id),
      });
      if (app?.jobId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.application.byJob(app.jobId),
        });
      }
      toast.success(t('statusUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Thêm ghi chú nội bộ cho đơn ứng tuyển (chỉ Recruiter xem được). */
export function useCreateApplicationNote() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => {
      const res = await apiClient.post(`/applications/${id}/notes`, {
        content,
      });
      return res.data.data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.detail(id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.notes(id),
      });
      toast.success(t('noteAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Lên lịch phỏng vấn cho ứng viên và gửi thông báo tới Candidate. */
export function useCreateApplicationInterview() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async ({
      id,
      scheduledAt,
      location,
      note,
    }: {
      id: string;
      scheduledAt: string;
      location?: string;
      note?: string;
    }) => {
      const res = await apiClient.post(`/applications/${id}/interviews`, {
        scheduledAt,
        location: location || undefined,
        note: note || undefined,
      });
      return res.data.data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.detail(id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.interviews(id),
      });
      toast.success(t('interviewScheduled'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật lịch phỏng vấn đã đặt (Recruiter): invalidate detail + interviews và gửi email/notification. */
export function useUpdateApplicationInterview() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async ({
      applicationId,
      interviewId,
      scheduledAt,
      location,
      note,
    }: {
      applicationId: string;
      interviewId: string;
      scheduledAt?: string;
      location?: string;
      note?: string;
    }) => {
      const res = await apiClient.put(
        `/applications/${applicationId}/interviews/${interviewId}`,
        {
          scheduledAt,
          location,
          note,
        },
      );
      return res.data.data;
    },
    onSuccess: (_, { applicationId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.detail(applicationId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.interviews(applicationId),
      });
      toast.success(t('interviewUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa lịch phỏng vấn đã đặt (Recruiter): invalidate detail + interviews và thông báo hủy lịch. */
export function useDeleteApplicationInterview() {
  const queryClient = useQueryClient();
  const t = useTranslations('application');
  return useMutation({
    mutationFn: async ({
      applicationId,
      interviewId,
    }: {
      applicationId: string;
      interviewId: string;
    }) => {
      const res = await apiClient.delete(
        `/applications/${applicationId}/interviews/${interviewId}`,
      );
      return res.data.data;
    },
    onSuccess: (_, { applicationId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.detail(applicationId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.application.interviews(applicationId),
      });
      toast.success(t('interviewDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

