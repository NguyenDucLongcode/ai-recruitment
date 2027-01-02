'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ROUTES } from '@/lib/constants/routes';
import { useCreateApplication } from '@/lib/hooks/use-application';
import { useCvs } from '@/lib/hooks/use-candidate';

export interface ApplyDialogJob {
  id: string;
  title: string;
  companyName?: string | null;
}

/**
 * Dialog ứng tuyển dùng chung cho toàn bộ khu vực Candidate
 * (card danh sách việc làm, trang chi tiết job và card gợi ý việc làm từ AI).
 * Tự động preselect `defaultCvId` (nếu có) hoặc CV mặc định của người dùng.
 */
export function ApplyDialog({
  job,
  open,
  onOpenChange,
  defaultCvId,
  onSuccess,
}: {
  job: ApplyDialogJob | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCvId?: string;
  onSuccess?: () => void;
}) {
  const tJob = useTranslations('job');
  const tAi = useTranslations('ai');
  const tCommon = useTranslations('common');

  const { data: cvs = [] } = useCvs();
  const applyMutation = useCreateApplication();

  // Lưu CV do user tự chọn; nếu chưa chọn (hoặc CV không còn trong danh sách) thì tự suy diễn CV ưu tiên
  const [manualCvId, setManualCvId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');

  const selectedCvId = useMemo(() => {
    if (manualCvId && cvs.some((c) => c.id === manualCvId)) {
      return manualCvId;
    }
    const preferred =
      (defaultCvId ? cvs.find((c) => c.id === defaultCvId) : undefined) ??
      cvs.find((c) => c.isDefault) ??
      cvs[0];
    return preferred?.id ?? '';
  }, [manualCvId, cvs, defaultCvId]);

  const setSelectedCvId = setManualCvId;

  const handleSubmit = () => {
    if (!job || !selectedCvId) return;
    applyMutation.mutate(
      {
        jobId: job.id,
        cvId: selectedCvId,
        coverLetter: coverLetter.trim() || undefined,
      },
      {
        onSuccess: () => {
          setCoverLetter('');
          setManualCvId('');
          onOpenChange(false);
          onSuccess?.();
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setManualCvId('');
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>{tJob('applyDialogTitle')}</DialogTitle>
          <DialogDescription>
            {tJob('applyDialogDesc', { title: job?.title ?? '' })}
          </DialogDescription>
        </DialogHeader>

        {cvs.length === 0 ? (
          <div className="space-y-3 py-2 text-sm">
            <p className="text-muted-foreground">{tJob('noCvHint')}</p>
            <Link
              href={ROUTES.CANDIDATE.CVS}
              className={buttonVariants({ className: 'w-full' })}
              onClick={() => onOpenChange(false)}
            >
              {tJob('uploadCvLink')}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>{tJob('selectCvLabel')}</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                value={selectedCvId}
                onChange={(e) => setSelectedCvId(e.target.value)}
              >
                {cvs.map((cv) => (
                  <option key={cv.id} value={cv.id}>
                    {cv.fileName} {cv.isDefault ? tAi('defaultTag') : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{tJob('coverLetterLabel')}</Label>
              <Textarea
                rows={4}
                placeholder={tJob('coverLetterPlaceholder')}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={!selectedCvId || applyMutation.isPending}
              >
                {applyMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {tJob('submitApplication')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
