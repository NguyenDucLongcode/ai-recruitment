'use client';

import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  FileText,
  GraduationCap,
  Lightbulb,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type {
  AiAnalysisResult,
  AiEvaluateResult,
} from '@/lib/types/candidate';

/**
 * Hiển thị kết quả phân tích cấu trúc CV (AI-CAN-01) và chấm điểm chất lượng CV (AI-CAN-02) theo i18n.
 */
export function AiAnalysisResultView({
  analyzeResult,
  evaluateResult,
}: {
  analyzeResult?: AiAnalysisResult | null;
  evaluateResult?: AiEvaluateResult | null;
}) {
  const t = useTranslations('ai');
  const tCommon = useTranslations('common');

  return (
    <div className="space-y-6">
      {evaluateResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{t('evaluateTitle')}</span>
              <span className="rounded-full bg-primary/10 px-4 py-1 text-lg font-bold text-primary">
                {evaluateResult.score}/100
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, evaluateResult.score))}%`,
                }}
              />
            </div>

            {evaluateResult.explanation && (
              <p className="text-sm text-muted-foreground">
                {evaluateResult.explanation}
              </p>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  {t('strengthsTitle')}
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs text-emerald-900 dark:text-emerald-200">
                  {(evaluateResult.strengths ?? []).map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  {t('improvementsTitle')}
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs text-amber-900 dark:text-amber-200">
                  {(evaluateResult.improvements ?? []).map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-300">
                  <Lightbulb className="h-4 w-4" />
                  {t('suggestionsTitle')}
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs text-blue-900 dark:text-blue-200">
                  {(evaluateResult.suggestions ?? []).map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {analyzeResult && (
        <Card>
          <CardHeader>
            <CardTitle>{t('extractedTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {analyzeResult.summary && (
              <div className="rounded-lg border border-border bg-muted/40 p-4">
                <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <FileText className="h-4 w-4 text-primary" />
                  {t('summaryTitle')}
                </h4>
                <p className="text-sm text-muted-foreground">
                  {analyzeResult.summary}
                </p>
              </div>
            )}

            <div>
              <h4 className="mb-2 text-sm font-semibold">{t('skillsTitle')}</h4>
              <div className="flex flex-wrap gap-2">
                {(analyzeResult.skills ?? []).length > 0 ? (
                  analyzeResult.skills.map((skill, idx) => (
                    <Badge key={idx} variant="secondary">
                      {skill}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t('noSkills')}
                  </p>
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Briefcase className="h-4 w-4 text-primary" />
                {t('experiencesTitle')}
              </h4>
              <div className="space-y-3 border-l-2 border-border pl-4">
                {(analyzeResult.experiences ?? []).map((exp, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <p className="text-sm font-medium">
                      {exp.position} — {exp.company}
                    </p>
                    {(exp.startDate || exp.endDate) && (
                      <p className="text-xs text-muted-foreground">
                        {exp.startDate ?? '?'} →{' '}
                        {exp.endDate ?? tCommon('present')}
                      </p>
                    )}
                    {exp.description && (
                      <p className="text-xs text-muted-foreground">
                        {exp.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                  <GraduationCap className="h-4 w-4 text-primary" />
                  {t('educationsTitle')}
                </h4>
                <div className="space-y-2">
                  {(analyzeResult.educations ?? []).map((edu, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-border p-3 text-sm"
                    >
                      <p className="font-medium">{edu.school}</p>
                      <p className="text-xs text-muted-foreground">
                        {edu.degree}
                        {edu.major ? ` — ${edu.major}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                  <Award className="h-4 w-4 text-primary" />
                  {t('certificatesTitle')}
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                  {(analyzeResult.certificates ?? []).length > 0 ? (
                    analyzeResult.certificates.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))
                  ) : (
                    <li>{t('noCertificates')}</li>
                  )}
                </ul>
              </div>
            </div>

            {(analyzeResult.missingInfo ?? []).length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
                <h4 className="mb-1.5 text-sm font-semibold text-amber-700 dark:text-amber-300">
                  {t('missingInfoTitle')}
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs text-amber-900 dark:text-amber-200">
                  {analyzeResult.missingInfo.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
