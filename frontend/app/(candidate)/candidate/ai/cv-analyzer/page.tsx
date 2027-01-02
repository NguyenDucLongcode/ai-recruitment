'use client';

import { Award, Clock, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { AiAnalysisResultView } from '@/components/candidate/ai-analysis-result';
import { ProfileMismatchBanner } from '@/components/candidate/profile-mismatch-banner';
import { SuggestedJobs } from '@/components/candidate/suggested-jobs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getErrorMessage } from '@/lib/client/api-client';
import { useAnalyzeCv, useEvaluateCv } from '@/lib/hooks/use-ai';
import { useAiHistory, useCvs } from '@/lib/hooks/use-candidate';
import type {
  AiAnalysisResult,
  AiEvaluateResult,
} from '@/lib/types/candidate';
import { formatDateTime } from '@/lib/utils/format';

/**
 * Trang Phân tích & Đánh giá CV bằng AI:
 * - Tự động tải kết quả analyze/evaluate mới nhất từ GET /api/bff/candidate/ai-history
 *   khi người dùng chọn CV (tránh mất dữ liệu khi F5 hoặc chuyển trang).
 * - Hiển thị ProfileMismatchBanner khi CV có kỹ năng chưa có trong hồ sơ.
 * - Truyền `locale` hiện tại (vi/en) khi phân tích lại để kết quả AI khớp ngôn ngữ UI.
 */
function CvAnalyzerContent() {
  const locale = useLocale();
  const t = useTranslations('ai');
  const searchParams = useSearchParams();
  const initialCvId = searchParams.get('cvId') ?? '';

  const { data: cvs = [], isLoading: loadingCvs } = useCvs();
  const { data: aiHistory = [] } = useAiHistory();
  // Lưu lựa chọn CV thủ công của user; nếu rỗng tự động fallback về CV mặc định để tránh setState trong useEffect
  const [manualCvId, setManualCvId] = useState(initialCvId);
  const selectedCvId = useMemo(() => {
    if (manualCvId) return manualCvId;
    if (cvs.length === 0) return '';
    return (cvs.find((c) => c.isDefault) ?? cvs[0]).id;
  }, [manualCvId, cvs]);
  const setSelectedCvId = setManualCvId;

  const analyzeMutation = useAnalyzeCv();
  const evaluateMutation = useEvaluateCv();

  // Lọc lịch sử AI cho CV đang chọn (aiHistory đã được backend sắp xếp createdAt desc)
  const { savedAnalyze, savedAnalyzeAt, savedEvaluate, savedEvaluateAt } =
    useMemo(() => {
      if (!selectedCvId) {
        return {
          savedAnalyze: null,
          savedAnalyzeAt: null,
          savedEvaluate: null,
          savedEvaluateAt: null,
        };
      }

      const cvLogs = aiHistory.filter(
        (item) => item.targetType === 'CV' && item.targetId === selectedCvId,
      );

      const analyzeItem = cvLogs.find(
        (item) =>
          item.resultJson &&
          item.resultJson.type !== 'evaluate' &&
          Array.isArray(item.resultJson.skills),
      );

      const evaluateItem = cvLogs.find(
        (item) =>
          item.resultJson &&
          (item.resultJson.type === 'evaluate' ||
            typeof item.resultJson.score === 'number'),
      );

      return {
        savedAnalyze: (analyzeItem?.resultJson as unknown as AiAnalysisResult) ?? null,
        savedAnalyzeAt: analyzeItem?.createdAt ?? null,
        savedEvaluate:
          (evaluateItem?.resultJson as unknown as AiEvaluateResult) ?? null,
        savedEvaluateAt: evaluateItem?.createdAt ?? null,
      };
    }, [aiHistory, selectedCvId]);

  // Ưu tiên dữ liệu vừa chạy mutation trong phiên hiện tại, fallback sang lịch sử đã lưu từ DB
  const activeAnalyze =
    analyzeMutation.variables === selectedCvId && analyzeMutation.data
      ? analyzeMutation.data
      : savedAnalyze;

  const activeEvaluate =
    evaluateMutation.variables === selectedCvId && evaluateMutation.data
      ? evaluateMutation.data
      : savedEvaluate;

  const isBusy = analyzeMutation.isPending || evaluateMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('pageTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pageSubtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('selectCvTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <select
            className="flex h-9 flex-1 rounded-md border border-input bg-background px-3 py-1 text-sm"
            disabled={loadingCvs || isBusy}
            value={selectedCvId}
            onChange={(e) => setSelectedCvId(e.target.value)}
          >
            {cvs.length === 0 ? (
              <option value="">{t('noCvOption')}</option>
            ) : (
              cvs.map((cv) => (
                <option key={cv.id} value={cv.id}>
                  {cv.fileName} {cv.isDefault ? t('defaultTag') : ''}
                </option>
              ))
            )}
          </select>

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!selectedCvId || isBusy}
              onClick={() => analyzeMutation.mutate(selectedCvId)}
            >
              {analyzeMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : activeAnalyze ? (
                <RefreshCw className="mr-2 h-4 w-4" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {activeAnalyze ? t('reanalyzeBtn') : t('analyzeBtn')}
            </Button>

            <Button
              variant="secondary"
              disabled={!selectedCvId || isBusy}
              onClick={() => evaluateMutation.mutate(selectedCvId)}
            >
              {evaluateMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Award className="mr-2 h-4 w-4" />
              )}
              {activeEvaluate ? t('reEvaluateBtn') : t('evaluateBtn')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Ghi chú thời điểm phân tích / đánh giá gần nhất từ lịch sử */}
      {(savedAnalyzeAt || savedEvaluateAt) && !isBusy && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {savedAnalyzeAt && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {t('analyzedAt', {
                date: formatDateTime(savedAnalyzeAt, locale),
              })}
            </span>
          )}
          {savedEvaluateAt && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {t('evaluatedAt', {
                date: formatDateTime(savedEvaluateAt, locale),
              })}
            </span>
          )}
        </div>
      )}

      {isBusy && (
        <Card className="border-primary/30 bg-primary/5 p-6 text-center">
          <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-primary" />
          <p className="font-medium">{t('analyzingBanner')}</p>
        </Card>
      )}

      {(analyzeMutation.isError || evaluateMutation.isError) && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {getErrorMessage(analyzeMutation.error ?? evaluateMutation.error)}
        </div>
      )}

      {/* Banner cảnh báo chênh lệch kỹ năng giữa CV và Hồ sơ (có nút + Thêm vào hồ sơ) */}
      {activeAnalyze?.profileMismatch && (
        <ProfileMismatchBanner mismatch={activeAnalyze.profileMismatch} />
      )}

      {!isBusy && !activeAnalyze && !activeEvaluate && selectedCvId && (
        <Card className="border-dashed p-10 text-center text-sm text-muted-foreground">
          {t('notAnalyzedYet')}
        </Card>
      )}

      <AiAnalysisResultView
        analyzeResult={activeAnalyze}
        evaluateResult={activeEvaluate}
      />

      {/* Section gợi ý việc làm phù hợp với CV đang chọn */}
      {selectedCvId && (
        <div className="space-y-3 pt-2">
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>{t('suggestTitle')}</span>
          </h3>

          {activeAnalyze ? (
            <SuggestedJobs cvId={selectedCvId} />
          ) : (
            <Card className="flex flex-col items-start justify-between gap-3 border-dashed p-5 sm:flex-row sm:items-center">
              <p className="text-sm text-muted-foreground">
                {t('analyzeToSuggestHint')}
              </p>
              <Button
                size="sm"
                disabled={isBusy}
                onClick={() => analyzeMutation.mutate(selectedCvId)}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                {t('analyzeBtn')}
              </Button>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export default function CandidateAiAnalyzerPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        </Card>
      }
    >
      <CvAnalyzerContent />
    </Suspense>
  );
}
