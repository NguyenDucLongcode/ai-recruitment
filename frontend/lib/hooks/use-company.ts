'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import type { ApiResponse } from '@/lib/types/api';
import type { Company, CompanyRecruiterMember } from '@/lib/types/company';

/** Lấy thông tin doanh nghiệp của Recruiter hiện tại (key: company.me). */
export function useMyCompany() {
  return useQuery({
    queryKey: queryKeys.company.me(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Company | null>>(
        '/companies/me',
      );
      return res.data.data;
    },
    retry: false,
  });
}

/** Đăng ký hồ sơ doanh nghiệp mới (PENDING verification). */
export function useCreateCompany() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      description?: string;
      address?: string;
      contactEmail?: string;
    }) => {
      const res = await apiClient.post<ApiResponse<Company>>(
        '/companies',
        payload,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.company.me() });
      toast.success(t('companyCreated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật thông tin doanh nghiệp và invalidate company.me. */
export function useUpdateCompany() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        name?: string;
        description?: string;
        address?: string;
        contactEmail?: string;
      };
    }) => {
      const res = await apiClient.put<ApiResponse<Company>>(
        `/companies/${id}`,
        payload,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.company.me() });
      toast.success(t('companyUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Upload logo công ty (.png/.jpg/.jpeg tối đa 2MB). */
export function useUploadCompanyLogo() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiClient.post<ApiResponse<Company>>(
        `/companies/${id}/logo`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.company.me() });
      toast.success(t('logoUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Lấy danh sách thành viên recruiter thuộc công ty. */
export function useCompanyRecruiters(companyId?: string) {
  return useQuery({
    queryKey: queryKeys.company.recruiters(companyId ?? ''),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CompanyRecruiterMember[]>>(
        `/companies/${companyId}/recruiters`,
      );
      return res.data.data;
    },
    enabled: Boolean(companyId),
  });
}

/** Thêm recruiter vào công ty theo email. */
export function useAddCompanyRecruiter() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async ({
      companyId,
      email,
    }: {
      companyId: string;
      email: string;
    }) => {
      const res = await apiClient.post<ApiResponse<CompanyRecruiterMember>>(
        `/companies/${companyId}/recruiters`,
        { email },
      );
      return res.data.data;
    },
    onSuccess: (_, { companyId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.company.recruiters(companyId),
      });
      toast.success(t('recruiterAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa recruiter khỏi công ty (không cho phép xóa người cuối cùng). */
export function useRemoveCompanyRecruiter() {
  const queryClient = useQueryClient();
  const t = useTranslations('recruiter');
  return useMutation({
    mutationFn: async ({
      companyId,
      userId,
    }: {
      companyId: string;
      userId: string;
    }) => {
      await apiClient.delete(`/companies/${companyId}/recruiters/${userId}`);
    },
    onSuccess: (_, { companyId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.company.recruiters(companyId),
      });
      toast.success(t('recruiterRemoved'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
