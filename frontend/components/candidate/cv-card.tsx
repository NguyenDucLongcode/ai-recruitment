'use client';

import {
  Download,
  FileText,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ROUTES } from '@/lib/constants/routes';
import type { CvFile } from '@/lib/types/candidate';
import { formatDateTime } from '@/lib/utils/format';

/**
 * Card hiển thị thông tin 1 file CV cùng các thao tác: Tải xuống (BFF stream), Đặt mặc định, Phân tích AI và Xóa.
 */
export function CvCard({
  cv,
  onSetDefault,
  onDelete,
  isBusy,
}: {
  cv: CvFile;
  onSetDefault: (id: string) => void;
  onDelete: (cv: CvFile) => void;
  isBusy?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations('cv');
  const tCommon = useTranslations('common');

  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate text-base" title={cv.fileName}>
                {cv.fileName}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {t('uploadedAt', { date: formatDateTime(cv.uploadedAt, locale) })}
              </p>
            </div>
          </div>

          {cv.isDefault && (
            <Badge className="shrink-0 bg-emerald-600 text-white hover:bg-emerald-600">
              {t('defaultBadge')}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pb-3">
        <Link
          href={`${ROUTES.CANDIDATE.AI_CV_ANALYZER}?cvId=${cv.id}`}
          className={buttonVariants({
            variant: 'secondary',
            size: 'sm',
            className: 'w-full gap-1.5',
          })}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t('analyzeWithAi')}
        </Link>
      </CardContent>

      <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-3">
        <a
          href={`/api/bff/candidate/cvs/${cv.id}/download`}
          download={cv.fileName}
          className={buttonVariants({
            variant: 'outline',
            size: 'sm',
            className: 'flex-1 gap-1.5',
          })}
        >
          <Download className="h-3.5 w-3.5" />
          {t('download')}
        </a>

        {!cv.isDefault && (
          <Button
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => onSetDefault(cv.id)}
            className="flex-1 gap-1.5"
          >
            <Star className="h-3.5 w-3.5" />
            {t('setDefault')}
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon-sm"
          disabled={isBusy}
          onClick={() => onDelete(cv)}
          aria-label={tCommon('delete')}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  );
}
