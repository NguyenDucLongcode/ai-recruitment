'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import type { ApiResponse } from '@/lib/types/api';
import type { Job, JobStatus } from '@/lib/types/job';

export interface JobQueryParams {
  q?: string;
  location?: string;
  salaryMin?: number;
  salaryMax?: number;
  experienceRequired?: number;
  employmentType?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface SaveJobPayload {
  title: string;
  description: string;
  location: string;
  salaryMin?: number;
  salaryMax?: number;
  experienceRequired?: number;
  employmentType?: string;
  deadline?: string;
  skills?: Array<{ name: string; isRequired: boolean }>;
}

/**
 * Tìm kiếm và lọc tin tuyển dụng công khai (APPROVED, còn hạn) qua BFF /api/bff/jobs.
 */
export function useJobs(filters: JobQueryParams) {
  const cleanParams: Record<string, unknown> = {};
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && !Number.isNaN(v)) {
      cleanParams[k] = v;
    }
  });

  return useQuery({
    queryKey: queryKeys.job.list(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResult<Job>>>(
        '/jobs',
        { params: cleanParams },
      );
      return res.data.data;
    },
  });
}

/** Lấy chi tiết một tin tuyển dụng công khai theo id (key: job.detail(id)). */
export function useJobDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.job.detail(id),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Job>>(`/jobs/${id}`);
      return res.data.data;
    },
    enabled: Boolean(id),
    retry: false,
  });
}

// ==================== Recruiter Job Hooks ====================

/** Lấy danh sách tin tuyển dụng của công ty thuộc Recruiter hiện tại (mọi trạng thái). */
export function useMyJobs(params?: {
  status?: JobStatus | '';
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
    queryKey: queryKeys.job.me(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedResult<Job>>>(
        '/jobs/me',
        { params: cleanParams },
      );
      return res.data.data;
    },
  });
}

/** Lấy chi tiết tin tuyển dụng của công ty (kể cả DRAFT/PENDING/REJECTED). */
export function useMyJobDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.job.myDetail(id),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Job>>(`/jobs/me/${id}`);
      return res.data.data;
    },
    enabled: Boolean(id),
    retry: false,
  });
}

/** Tạo tin tuyển dụng mới (mặc định DRAFT). */
export function useCreateJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async (payload: SaveJobPayload) => {
      const res = await apiClient.post<ApiResponse<Job>>('/jobs', payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      toast.success(t('jobCreated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật tin tuyển dụng (nếu APPROVED sẽ reset về DRAFT). */
export function useUpdateJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: SaveJobPayload;
    }) => {
      const res = await apiClient.put<ApiResponse<Job>>(`/jobs/${id}`, payload);
      return res.data.data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.myDetail(id) });
      toast.success(t('jobUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Gửi duyệt tin tuyển dụng (DRAFT -> PENDING). */
export function useSubmitJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post<ApiResponse<Job>>(`/jobs/${id}/submit`);
      return res.data.data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.myDetail(id) });
      toast.success(t('jobSubmitted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Lưu trữ tin tuyển dụng (-> ARCHIVED). */
export function useArchiveJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post<ApiResponse<Job>>(`/jobs/${id}/archive`);
      return res.data.data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.myDetail(id) });
      toast.success(t('jobArchived'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
