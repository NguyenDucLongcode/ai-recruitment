'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import type {
  ApiResponse,
  Paginated,
  Role,
  UserStatus,
} from '@/lib/types/api';
import type {
  AdminApplicationDetail,
  AdminApplicationItem,
  AdminDashboardStats,
  AdminJobItem,
  AdminUserDetail,
  AdminUserItem,
} from '@/lib/types/admin';
import type { ApplicationStatus } from '@/lib/types/application';
import type { Company, CompanyVerificationStatus } from '@/lib/types/company';
import type { JobStatus } from '@/lib/types/job';

interface PaginatedAdmin<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// ==================== Dashboard ====================

/** Lấy thống kê tổng quan hệ thống cho Admin Dashboard (GET /api/bff/admin/dashboard). */
export function useAdminDashboard() {
  return useQuery({
    queryKey: queryKeys.admin.dashboard(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AdminDashboardStats>>(
        '/admin/dashboard',
      );
      return res.data.data;
    },
  });
}

// ==================== Users ====================

/** Lấy danh sách người dùng có lọc theo role, status, keyword (email) và phân trang. */
export function useAdminUsers(filters: {
  role?: Role | '';
  status?: UserStatus | '';
  keyword?: string;
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, unknown> = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 10,
  };
  if (filters.role) cleanParams.role = filters.role;
  if (filters.status) cleanParams.status = filters.status;
  if (filters.keyword?.trim()) cleanParams.keyword = filters.keyword.trim();

  return useQuery({
    queryKey: queryKeys.admin.users(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedAdmin<AdminUserItem>>>(
        '/admin/users',
        { params: cleanParams },
      );
      return res.data.data;
    },
  });
}

/** Lấy chi tiết 1 người dùng theo id (không chứa passwordHash / refreshTokens). */
export function useAdminUserDetail(id?: string | null) {
  return useQuery({
    queryKey: queryKeys.admin.userDetail(id ?? ''),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AdminUserDetail>>(
        `/admin/users/${id}`,
      );
      return res.data.data;
    },
    enabled: Boolean(id),
  });
}

/** Khóa tài khoản người dùng (PUT /api/bff/admin/users/:id/lock). */
export function useLockUser() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<AdminUserItem>>(
        `/admin/users/${id}/lock`,
      );
      return res.data.data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.userDetail(id),
      });
      toast.success(t('userLockedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Mở khóa tài khoản người dùng (PUT /api/bff/admin/users/:id/unlock). */
export function useUnlockUser() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<AdminUserItem>>(
        `/admin/users/${id}/unlock`,
      );
      return res.data.data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.userDetail(id),
      });
      toast.success(t('userUnlockedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Companies ====================

/** Lấy danh sách doanh nghiệp có lọc theo verificationStatus, keyword (name) và phân trang. */
export function useAdminCompanies(filters: {
  verificationStatus?: CompanyVerificationStatus | '';
  keyword?: string;
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, unknown> = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 10,
  };
  if (filters.verificationStatus) {
    cleanParams.verificationStatus = filters.verificationStatus;
  }
  if (filters.keyword?.trim()) cleanParams.keyword = filters.keyword.trim();

  return useQuery({
    queryKey: queryKeys.admin.companies(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedAdmin<Company>>>(
        '/admin/companies',
        { params: cleanParams },
      );
      return res.data.data;
    },
  });
}

/** Xác minh doanh nghiệp (PUT /api/bff/admin/companies/:id/verify). */
export function useVerifyCompany() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<Company>>(
        `/admin/companies/${id}/verify`,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.company.all });
      toast.success(t('companyVerifiedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Từ chối doanh nghiệp kèm lý do (PUT /api/bff/admin/companies/:id/reject). */
export function useRejectCompany() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await apiClient.put<ApiResponse<Company>>(
        `/admin/companies/${id}/reject`,
        { reason },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.company.all });
      toast.success(t('companyRejectedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Khóa doanh nghiệp vi phạm (PUT /api/bff/admin/companies/:id/lock). */
export function useLockCompany() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<Company>>(
        `/admin/companies/${id}/lock`,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.company.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      toast.success(t('companyLockedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Jobs ====================

/** Lấy danh sách tin tuyển dụng mọi trạng thái cho Admin kiểm duyệt. */
export function useAdminJobs(filters: {
  status?: JobStatus | '';
  companyId?: string;
  keyword?: string;
  page?: number;
  limit?: number;
}) {
  const cleanParams: Record<string, unknown> = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 10,
  };
  if (filters.status) cleanParams.status = filters.status;
  if (filters.companyId) cleanParams.companyId = filters.companyId;
  if (filters.keyword?.trim()) cleanParams.keyword = filters.keyword.trim();

  return useQuery({
    queryKey: queryKeys.admin.jobs(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<PaginatedAdmin<AdminJobItem>>>(
        '/admin/jobs',
        { params: cleanParams },
      );
      return res.data.data;
    },
  });
}

/** Duyệt tin tuyển dụng PENDING -> APPROVED (PUT /api/bff/admin/jobs/:id/approve). */
export function useApproveJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<AdminJobItem>>(
        `/admin/jobs/${id}/approve`,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      toast.success(t('jobApprovedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Từ chối tin tuyển dụng PENDING -> REJECTED kèm lý do (PUT /api/bff/admin/jobs/:id/reject). */
export function useRejectJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await apiClient.put<ApiResponse<AdminJobItem>>(
        `/admin/jobs/${id}/reject`,
        { reason },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      toast.success(t('jobRejectedSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Ẩn tin tuyển dụng vi phạm APPROVED -> ARCHIVED (PUT /api/bff/admin/jobs/:id/hide). */
export function useHideJob() {
  const queryClient = useQueryClient();
  const t = useTranslations('admin');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<AdminJobItem>>(
        `/admin/jobs/${id}/hide`,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.job.all });
      toast.success(t('jobHiddenSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export interface AdminApplicationsFilter {
  status?: ApplicationStatus;
  jobId?: string;
  candidateId?: string;
  keyword?: string;
  page?: number;
  limit?: number;
}

/** Lấy danh sách toàn bộ đơn ứng tuyển trong hệ thống (GET /api/bff/admin/applications). */
export function useAdminApplications(filters: AdminApplicationsFilter) {
  const cleanParams: Record<string, unknown> = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 10,
  };
  if (filters.status) cleanParams.status = filters.status;
  if (filters.jobId) cleanParams.jobId = filters.jobId;
  if (filters.candidateId) cleanParams.candidateId = filters.candidateId;
  if (filters.keyword?.trim()) cleanParams.keyword = filters.keyword.trim();

  return useQuery({
    queryKey: queryKeys.admin.applications(cleanParams),
    queryFn: async () => {
      const res = await apiClient.get<
        ApiResponse<Paginated<AdminApplicationItem>>
      >('/admin/applications', { params: cleanParams });
      return res.data.data;
    },
  });
}

/** Lấy chi tiết một đơn ứng tuyển bất kỳ cho Admin (GET /api/bff/admin/applications/:id). */
export function useAdminApplicationDetail(id?: string | null) {
  return useQuery({
    queryKey: queryKeys.admin.applicationDetail(id ?? ''),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AdminApplicationDetail>>(
        `/admin/applications/${id}`,
      );
      return res.data.data;
    },
    enabled: Boolean(id),
  });
}
