'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import type { ApiResponse } from '@/lib/types/api';
import type {
  AiAnalysisHistoryItem,
  CandidateCertificate,
  CandidateEducation,
  CandidateExperience,
  CandidateProfile,
  CandidateProject,
  CandidateSkill,
  CvFile,
} from '@/lib/types/candidate';
import type {
  CertificateFormValues,
  EducationFormValues,
  ExperienceFormValues,
  ProjectFormValues,
  SkillFormValues,
  UpdateProfileFormValues,
} from '@/lib/validators/candidate.schema';

// ==================== Profile ====================

/** Lấy hồ sơ cá nhân của Candidate hiện tại (key: candidate.profile). */
export function useCandidateProfile() {
  return useQuery({
    queryKey: queryKeys.candidate.profile(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CandidateProfile | null>>(
        '/candidate/profile',
      );
      return res.data.data;
    },
  });
}

/** Cập nhật hồ sơ Candidate và invalidate candidate.profile để đồng bộ lại UI. */
export function useUpdateCandidateProfile() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (values: UpdateProfileFormValues) => {
      const res = await apiClient.put<ApiResponse<CandidateProfile>>(
        '/candidate/profile',
        values,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.profile() });
      toast.success(t('profileUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Skills ====================

/** Lấy danh sách kỹ năng của Candidate (key: candidate.skills). */
export function useSkills() {
  return useQuery({
    queryKey: queryKeys.candidate.skills(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CandidateSkill[]>>(
        '/candidate/skills',
      );
      return res.data.data;
    },
  });
}

/** Thêm kỹ năng mới và invalidate candidate.skills. */
export function useCreateSkill() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (values: SkillFormValues) => {
      const res = await apiClient.post<ApiResponse<CandidateSkill>>(
        '/candidate/skills',
        values,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.skills() });
      toast.success(t('skillAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật kỹ năng theo id và invalidate candidate.skills. */
export function useUpdateSkill() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: string;
      values: Partial<SkillFormValues>;
    }) => {
      const res = await apiClient.put<ApiResponse<CandidateSkill>>(
        `/candidate/skills/${id}`,
        values,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.skills() });
      toast.success(t('skillUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa kỹ năng theo id và invalidate candidate.skills. */
export function useDeleteSkill() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidate/skills/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.skills() });
      toast.success(t('skillDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Experiences ====================

/** Lấy danh sách kinh nghiệm làm việc của Candidate (key: candidate.experiences). */
export function useExperiences() {
  return useQuery({
    queryKey: queryKeys.candidate.experiences(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CandidateExperience[]>>(
        '/candidate/experiences',
      );
      return res.data.data;
    },
  });
}

/** Chuyển giá trị tháng YYYY-MM sang chuỗi ISO hoặc undefined nếu rỗng. */
function cleanMonthPayload(value?: string) {
  return value && value.trim() ? value.trim() : undefined;
}

/** Thêm kinh nghiệm làm việc mới và invalidate candidate.experiences. */
export function useCreateExperience() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (values: ExperienceFormValues) => {
      const res = await apiClient.post<ApiResponse<CandidateExperience>>(
        '/candidate/experiences',
        {
          ...values,
          startDate: values.startDate,
          endDate: cleanMonthPayload(values.endDate),
          description: values.description || undefined,
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.experiences(),
      });
      toast.success(t('experienceAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật kinh nghiệm làm việc theo id và invalidate candidate.experiences. */
export function useUpdateExperience() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: string;
      values: ExperienceFormValues;
    }) => {
      const res = await apiClient.put<ApiResponse<CandidateExperience>>(
        `/candidate/experiences/${id}`,
        {
          ...values,
          startDate: values.startDate,
          endDate: cleanMonthPayload(values.endDate),
          description: values.description || undefined,
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.experiences(),
      });
      toast.success(t('experienceUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa kinh nghiệm làm việc theo id và invalidate candidate.experiences. */
export function useDeleteExperience() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidate/experiences/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.experiences(),
      });
      toast.success(t('experienceDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Educations ====================

/** Lấy danh sách học vấn của Candidate (key: candidate.educations). */
export function useEducations() {
  return useQuery({
    queryKey: queryKeys.candidate.educations(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CandidateEducation[]>>(
        '/candidate/educations',
      );
      return res.data.data;
    },
  });
}

/** Thêm học vấn mới và invalidate candidate.educations. */
export function useCreateEducation() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (values: EducationFormValues) => {
      const res = await apiClient.post<ApiResponse<CandidateEducation>>(
        '/candidate/educations',
        {
          ...values,
          major: values.major || undefined,
          startDate: values.startDate,
          endDate: cleanMonthPayload(values.endDate),
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.educations(),
      });
      toast.success(t('educationAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật học vấn theo id và invalidate candidate.educations. */
export function useUpdateEducation() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: string;
      values: EducationFormValues;
    }) => {
      const res = await apiClient.put<ApiResponse<CandidateEducation>>(
        `/candidate/educations/${id}`,
        {
          ...values,
          major: values.major || undefined,
          startDate: values.startDate,
          endDate: cleanMonthPayload(values.endDate),
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.educations(),
      });
      toast.success(t('educationUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa học vấn theo id và invalidate candidate.educations. */
export function useDeleteEducation() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidate/educations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.educations(),
      });
      toast.success(t('educationDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Certificates ====================

/** Lấy danh sách chứng chỉ của Candidate (key: candidate.certificates). */
export function useCertificates() {
  return useQuery({
    queryKey: queryKeys.candidate.certificates(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CandidateCertificate[]>>(
        '/candidate/certificates',
      );
      return res.data.data;
    },
  });
}

/** Thêm chứng chỉ mới và invalidate candidate.certificates. */
export function useCreateCertificate() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (values: CertificateFormValues) => {
      const res = await apiClient.post<ApiResponse<CandidateCertificate>>(
        '/candidate/certificates',
        {
          name: values.name,
          issuer: values.issuer || undefined,
          issuedAt: cleanMonthPayload(values.issuedAt),
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.certificates(),
      });
      toast.success(t('certificateAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật chứng chỉ theo id và invalidate candidate.certificates. */
export function useUpdateCertificate() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: string;
      values: CertificateFormValues;
    }) => {
      const res = await apiClient.put<ApiResponse<CandidateCertificate>>(
        `/candidate/certificates/${id}`,
        {
          name: values.name,
          issuer: values.issuer || undefined,
          issuedAt: cleanMonthPayload(values.issuedAt),
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.certificates(),
      });
      toast.success(t('certificateUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa chứng chỉ theo id và invalidate candidate.certificates. */
export function useDeleteCertificate() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidate/certificates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.certificates(),
      });
      toast.success(t('certificateDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== Projects ====================

/** Lấy danh sách dự án cá nhân của Candidate (key: candidate.projects). */
export function useProjects() {
  return useQuery({
    queryKey: queryKeys.candidate.projects(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CandidateProject[]>>(
        '/candidate/projects',
      );
      return res.data.data;
    },
  });
}

/** Thêm dự án cá nhân mới và invalidate candidate.projects. */
export function useCreateProject() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (values: ProjectFormValues) => {
      const res = await apiClient.post<ApiResponse<CandidateProject>>(
        '/candidate/projects',
        {
          name: values.name,
          role: values.role || undefined,
          description: values.description || undefined,
          technologies: values.technologies || undefined,
          link: values.link || undefined,
          startDate: cleanMonthPayload(values.startDate),
          endDate: cleanMonthPayload(values.endDate),
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.projects(),
      });
      toast.success(t('projectAdded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Cập nhật dự án cá nhân theo id và invalidate candidate.projects. */
export function useUpdateProject() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: string;
      values: ProjectFormValues;
    }) => {
      const res = await apiClient.put<ApiResponse<CandidateProject>>(
        `/candidate/projects/${id}`,
        {
          name: values.name,
          role: values.role || undefined,
          description: values.description || undefined,
          technologies: values.technologies || undefined,
          link: values.link || undefined,
          startDate: cleanMonthPayload(values.startDate),
          endDate: cleanMonthPayload(values.endDate),
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.projects(),
      });
      toast.success(t('projectUpdated'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa dự án cá nhân theo id và invalidate candidate.projects. */
export function useDeleteProject() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidate/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.projects(),
      });
      toast.success(t('projectDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

// ==================== CVs ====================

/** Lấy danh sách CV đã tải lên của Candidate (key: candidate.cvs). */
export function useCvs() {
  return useQuery({
    queryKey: queryKeys.candidate.cvs(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CvFile[]>>('/candidate/cvs');
      return res.data.data;
    },
  });
}

/**
 * Tải lên CV mới (multipart/form-data field 'file'), hỗ trợ theo dõi tiến trình upload.
 * Sau khi thành công invalidate candidate.cvs.
 */
export function useUploadCv() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress?: (percent: number) => void;
    }) => {
      const formData = new FormData();
      formData.append('file', file);

      const res = await apiClient.post<ApiResponse<CvFile>>(
        '/candidate/cvs',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total && onProgress) {
              onProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.cvs() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.aiHistory(),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.ai.all });
      toast.success(t('cvUploaded'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Đặt CV mặc định và invalidate candidate.cvs. */
export function useSetDefaultCv() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.put<ApiResponse<CvFile>>(
        `/candidate/cvs/${id}/default`,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.cvs() });
      toast.success(t('cvDefaultSet'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Xóa CV và invalidate candidate.cvs. */
export function useDeleteCv() {
  const queryClient = useQueryClient();
  const t = useTranslations('candidate');
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/candidate/cvs/${id}`);
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.candidate.cvs() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.aiHistory(),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.ai.suggestJobs(id),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.ai.all });
      toast.success(t('cvDeleted'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/** Lấy lịch sử phân tích AI của các CV (key: candidate.aiHistory). */
export function useAiHistory() {
  return useQuery({
    queryKey: queryKeys.candidate.aiHistory(),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AiAnalysisHistoryItem[]>>(
        '/candidate/ai-history',
      );
      return res.data.data;
    },
  });
}
