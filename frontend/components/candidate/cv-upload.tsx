'use client';

import { Loader2, UploadCloud } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type DragEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useUploadCv } from '@/lib/hooks/use-candidate';
import { cn } from '@/lib/utils';
import { formatFileSize } from '@/lib/utils/format';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTS = ['.pdf', '.docx'];

/**
 * Khu vực tải lên CV hỗ trợ kéo-thả (drag & drop), kiểm tra định dạng .pdf/.docx, giới hạn 10MB và thanh tiến trình.
 */
export function CvUpload() {
  const t = useTranslations('cv');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const uploadMutation = useUploadCv();

  const validateAndUpload = (file?: File | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      toast.error(t('invalidFormat'));
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error(t('fileTooLarge', { size: formatFileSize(file.size) }));
      return;
    }

    setProgress(0);
    uploadMutation.mutate(
      {
        file,
        onProgress: (p) => setProgress(p),
      },
      {
        onSettled: () => setProgress(0),
      },
    );
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    validateAndUpload(file);
  };

  return (
    <Card
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'border-dashed transition-colors',
        dragging ? 'border-primary bg-primary/5' : 'border-border',
      )}
    >
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          {uploadMutation.isPending ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>
        <p className="font-medium">{t('dropzoneTitle')}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t('dropzoneHint')}</p>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx"
          className="hidden"
          onChange={(e) => {
            validateAndUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <Button
          type="button"
          variant="outline"
          className="mt-4"
          disabled={uploadMutation.isPending}
          onClick={() => inputRef.current?.click()}
        >
          {t('chooseFile')}
        </Button>

        {uploadMutation.isPending && (
          <div className="mt-4 w-full max-w-xs space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t('uploading', { progress })}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
