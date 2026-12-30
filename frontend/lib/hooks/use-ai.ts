'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import type { ApiResponse } from '@/lib/types/api';
import type {
  AiAnalysisResult,
  AiEvaluateResult,
} from '@/lib/types/candidate';

export interface SuggestedJobItem {
  jobId: string;
  similarity: number;
  matchedSkills: string[];
  missingSkills: string[];
  reason?: string;
  jobTitle?: string;
  companyName?: string;
  location?: string;
  salaryMin?: string | number | null;
  salaryMax?: string | number | null;
  employmentType?: string | null;
}

export interface SuggestJobsResponse {
  suggestions: SuggestedJobItem[];
  explanation?: string;
  needManualCheck?: string[];
}

export interface CvAnalysisCacheResponse {
  hasAnalyze: boolean;
  hasEvaluate: boolean;
  analyze: AiAnalysisResult | null;
  analyzedAt: string | null;
  evaluate: AiEvaluateResult | null;
  evaluatedAt: string | null;
}

/**
 * Lấy kết quả phân tích & đánh giá AI mới nhất đã lưu trong cache/DB cho 1 CV (GET /api/bff/ai/cv/:cvId/analysis).
 * Dùng cho cả Recruiter (xem hồ sơ ứng viên) và Candidate để tái sử dụng kết quả cũ mà không cần chạy lại LLM.
 */
export function useCvAnalysisCache(cvId?: string) {
  return useQuery({
    queryKey: queryKeys.ai.cvAnalysis(cvId),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<CvAnalysisCacheResponse>>(
        `/ai/cv/${cvId}/analysis`,
      );
      return res.data.data;
    },
    enabled: Boolean(cvId),
    retry: false,
  });
}

/**
 * Gọi AI phân tích cấu trúc CV (POST /api/bff/ai/cv/:cvId/analyze).
 * Kết quả AI cố định tiếng Việt theo yêu cầu đồ án; sau khi xong invalidate candidate.aiHistory và ai.suggestJobs.
 */
export function useAnalyzeCv() {
  const queryClient = useQueryClient();
  const t = useTranslations('ai');

  return useMutation({
    mutationFn: async (cvId: string) => {
      const res = await apiClient.post<ApiResponse<AiAnalysisResult>>(
        `/ai/cv/${cvId}/analyze`,
        {},
        { timeout: 120_000 },
      );
      return res.data.data;
    },
    onSuccess: (_, cvId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.aiHistory(),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.ai.cvAnalysis(cvId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.ai.suggestJobs(cvId),
      });
      toast.success(t('analyzeSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/**
 * Gọi AI chấm điểm chất lượng CV (POST /api/bff/ai/cv/:cvId/evaluate).
 * Kết quả AI cố định tiếng Việt theo yêu cầu đồ án.
 */
export function useEvaluateCv() {
  const queryClient = useQueryClient();
  const t = useTranslations('ai');

  return useMutation({
    mutationFn: async (cvId: string) => {
      const res = await apiClient.post<ApiResponse<AiEvaluateResult>>(
        `/ai/cv/${cvId}/evaluate`,
        {},
        { timeout: 120_000 },
      );
      return res.data.data;
    },
    onSuccess: (_, cvId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.candidate.aiHistory(),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.ai.cvAnalysis(cvId),
      });
      toast.success(t('evaluateSuccess'));
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

/**
 * Gợi ý việc làm phù hợp theo CV (hoặc hồ sơ nếu không truyền cvId):
 * - Gọi GET /api/bff/ai/jobs/suggest?cvId=<cvId>.
 * - Backend tự tận dụng AiAnalysisHistory + cache Redis TTL 1h.
 * - Timeout 120s để đủ thời gian nếu backend cần chạy analyzeCv ngầm lần đầu.
 */
export function useSuggestJobs(cvId?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.ai.suggestJobs(cvId),
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<SuggestJobsResponse>>(
        '/ai/jobs/suggest',
        {
          params: cvId ? { cvId } : undefined,
          timeout: 120_000,
        },
      );
      return res.data.data;
    },
    enabled: Boolean(enabled && cvId),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

// ==================== Recruiter AI Hooks ====================

export interface MatchRankingItem {
  applicationId: string;
  candidateId: string;
  candidateEmail: string;
  candidateName: string | null;
  cvId: string;
  cvFileName: string;
  status: string;
  appliedAt: string;
  overallScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation?: string;
}

export interface MatchCvJobResult {
  overallScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  criteria?: Array<{
    name: string;
    score: number;
    matched: boolean;
    reason: string;
  }>;
  missingCriteria?: string[];
  needManualCheck?: string[];
  explanation?: string;
}

/**
 * Xếp hạng toàn bộ ứng viên đã nộp vào một job bằng AI (GET /api/bff/ai/match/ranking).
 * Kết quả cố định tiếng Việt và được Redis cache phía backend 1 giờ.
 */
export function useMatchRanking(
  params: {
    jobId?: string;
    sortBy?: 'score' | 'date';
    skill?: string;
    limit?: number;
  },
  enabled = false,
) {
  const queryParams = {
    limit: 50,
    ...params,
  };
  return useQuery({
    queryKey: queryKeys.ai.ranking(queryParams),
    queryFn: async () => {
      const res = await apiClient.get<
        ApiResponse<{
          jobId: string;
          jobTitle: string;
          companyName?: string;
          items: MatchRankingItem[];
          meta?: { total: number; page: number; limit: number; totalPages: number };
        }>
      >('/ai/match/ranking', {
        params: queryParams,
        timeout: 120_000,
      });
      return res.data.data;
    },
    enabled: Boolean(enabled && params.jobId),
    retry: false,
  });
}

/**
 * Chấm điểm mức độ phù hợp giữa 1 CV và 1 Job cụ thể (POST /api/bff/ai/match).
 */
export function useMatchCvJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { jobId: string; cvId: string }) => {
      const res = await apiClient.post<ApiResponse<MatchCvJobResult>>(
        '/ai/match',
        payload,
        { timeout: 120_000 },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.ai.all });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

