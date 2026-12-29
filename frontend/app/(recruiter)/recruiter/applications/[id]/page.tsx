'use client';

import {
  ArrowLeft,
  Calendar,
  FileText,
  Loader2,
  Mail,
  MessageSquarePlus,
  Phone,
  User,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { APPLICATION_STATUS_META } from '@/lib/constants/application-status';
import { ROUTES } from '@/lib/constants/routes';
import {
  useCreateApplicationInterview,
  useCreateApplicationNote,
  useRecruiterApplicationDetail,
  useUpdateApplicationStatus,
} from '@/lib/hooks/use-application';
import type { ApplicationStatus } from '@/lib/types/application';
import { formatDateTime } from '@/lib/utils/format';

const RECRUITER_ALLOWED_STATUSES: ApplicationStatus[] = [
  'REVIEWING',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'HIRED',
  'REJECTED',
];

/**
 * Trang chi tiết hồ sơ ứng viên cho Recruiter (/recruiter/applications/[id]):
 * - Xem thông tin ứng viên, CV, cover letter.
 * - Đổi trạng thái đơn ứng tuyển (không cho chọn SUBMITTED/WITHDRAWN).
 * - Thêm & xem ghi chú nội bộ (chỉ Recruiter xem).
 * - Lên lịch phỏng vấn & xem lịch sử trạng thái.
 */
export default function RecruiterApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const appId = params.id;
  const locale = useLocale();

  const t = useTranslations('recruiter');
  const tApp = useTranslations('application');
  const tStatus = useTranslations('status.application');
  const tCommon = useTranslations('common');

  const { data: app, isLoading, isError } = useRecruiterApplicationDetail(appId);
  const updateStatus = useUpdateApplicationStatus();
  const createNote = useCreateApplicationNote();
  const createInterview = useCreateApplicationInterview();

  const [nextStatus, setNextStatus] = useState<ApplicationStatus>('REVIEWING');
  const [statusNote, setStatusNote] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [interviewLocation, setInterviewLocation] = useState('');
  const [interviewNote, setInterviewNote] = useState('');

  useEffect(() => {
    if (app && RECRUITER_ALLOWED_STATUSES.includes(app.status)) {
      setNextStatus(app.status);
    }
  }, [app]);

  if (isLoading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  if (isError || !app) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        {tApp('notFound')}
      </Card>
    );
  }

  const meta = APPLICATION_STATUS_META[app.status];
  const candidateName =
    app.candidate?.candidateProfile?.fullName ||
    app.candidate?.email ||
    app.candidateId;

  return (
    <div className="space-y-6">
      <Link
        href={`${ROUTES.RECRUITER.JOBS}/${app.jobId}/applications`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tCommon('back')}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('appDetailTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {app.job?.title} — {tApp('submittedAt', { date: formatDateTime(app.createdAt, locale) })}
          </p>
        </div>
        <Badge variant="outline" className={meta.className}>
          {tStatus(meta.labelKey)}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Cột trái: Thông tin ứng viên + Đổi trạng thái */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-primary" />
                <span>{t('candidateInfo')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-base font-semibold">{candidateName}</p>
              {app.candidate?.candidateProfile?.title && (
                <p className="text-primary">
                  {app.candidate.candidateProfile.title}
                </p>
              )}
              <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                {app.candidate?.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    {app.candidate.email}
                  </span>
                )}
                {app.candidate?.candidateProfile?.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {app.candidate.candidateProfile.phone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  {app.cvFile?.fileName ?? 'CV'}
                </span>
              </div>

              {app.coverLetter && (
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <p className="mb-1 text-xs font-semibold">
                    {tApp('coverLetter')}
                  </p>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {app.coverLetter}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Đổi trạng thái */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('updateStatusTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateStatus.mutate(
                    {
                      id: app.id,
                      status: nextStatus,
                      note: statusNote.trim() || undefined,
                    },
                    { onSuccess: () => setStatusNote('') },
                  );
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as ApplicationStatus)
                    }
                  >
                    {RECRUITER_ALLOWED_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {tStatus(st)}
                      </option>
                    ))}
                  </select>

                  <Input
                    placeholder={t('statusNotePlaceholder')}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={updateStatus.isPending}>
                  {updateStatus.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('updateStatusBtn')}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Ghi chú nội bộ */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquarePlus className="h-4 w-4 text-primary" />
                <span>{t('internalNotesTitle')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!noteContent.trim()) return;
                  createNote.mutate(
                    { id: app.id, content: noteContent.trim() },
                    { onSuccess: () => setNoteContent('') },
                  );
                }}
                className="space-y-2"
              >
                <Textarea
                  rows={2}
                  placeholder={t('notePlaceholder')}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={createNote.isPending || !noteContent.trim()}
                >
                  {t('addNoteBtn')}
                </Button>
              </form>

              <div className="space-y-2">
                {(app.internalNotes ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t('noNotes')}
                  </p>
                ) : (
                  app.internalNotes?.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg border border-border p-3 text-sm"
                    >
                      <p>{n.content}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {n.recruiter?.email ?? 'Recruiter'} •{' '}
                        {formatDateTime(n.createdAt, locale)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cột phải: Phỏng vấn & Lịch sử trạng thái */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-primary" />
                <span>{t('scheduleInterviewTitle')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!scheduledAt) return;
                  createInterview.mutate(
                    {
                      id: app.id,
                      scheduledAt: new Date(scheduledAt).toISOString(),
                      location: interviewLocation.trim() || undefined,
                      note: interviewNote.trim() || undefined,
                    },
                    {
                      onSuccess: () => {
                        setScheduledAt('');
                        setInterviewLocation('');
                        setInterviewNote('');
                      },
                    },
                  );
                }}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label className="text-xs">{t('interviewTimeLabel')}</Label>
                  <Input
                    required
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    {t('interviewLocationLabel')}
                  </Label>
                  <Input
                    placeholder={t('interviewLocationPlaceholder')}
                    value={interviewLocation}
                    onChange={(e) => setInterviewLocation(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t('interviewNoteLabel')}</Label>
                  <Textarea
                    rows={2}
                    value={interviewNote}
                    onChange={(e) => setInterviewNote(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={createInterview.isPending}
                >
                  {t('scheduleInterviewBtn')}
                </Button>
              </form>

              <div className="space-y-2 border-t border-border pt-3">
                {(app.interviews ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {tApp('noInterviews')}
                  </p>
                ) : (
                  app.interviews?.map((iv) => (
                    <div
                      key={iv.id}
                      className="rounded-lg border border-border p-2.5 text-xs"
                    >
                      <p className="font-semibold">
                        {formatDateTime(iv.scheduledAt, locale)}
                      </p>
                      {iv.location && (
                        <p className="text-muted-foreground">
                          {tApp('interviewLocation', { location: iv.location })}
                        </p>
                      )}
                      {iv.note && (
                        <p className="text-muted-foreground">
                          {tApp('interviewNote', { note: iv.note })}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {tApp('historyTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 border-l-2 border-border pl-4">
                {(app.statusHistories ?? []).map((h) => (
                  <div key={h.id} className="space-y-0.5">
                    <p className="text-sm font-medium">
                      {tStatus(APPLICATION_STATUS_META[h.newStatus].labelKey)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(h.changedAt, locale)}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
