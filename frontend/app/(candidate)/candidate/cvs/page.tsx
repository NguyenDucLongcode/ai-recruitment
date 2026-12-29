'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CvCard } from '@/components/candidate/cv-card';
import { CvUpload } from '@/components/candidate/cv-upload';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useCvs, useDeleteCv, useSetDefaultCv } from '@/lib/hooks/use-candidate';
import type { CvFile } from '@/lib/types/candidate';

export default function CandidateCvsPage() {
  const t = useTranslations('cv');
  const tCommon = useTranslations('common');
  const { data: cvs, isLoading } = useCvs();
  const setDefaultMutation = useSetDefaultCv();
  const deleteMutation = useDeleteCv();
  const [confirmDelete, setConfirmDelete] = useState<CvFile | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('pageTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pageSubtitle')}</p>
      </div>

      <CvUpload />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : !cvs || cvs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          {t('empty')}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cvs.map((cv) => (
            <CvCard
              key={cv.id}
              cv={cv}
              isBusy={setDefaultMutation.isPending || deleteMutation.isPending}
              onSetDefault={(id) => setDefaultMutation.mutate(id)}
              onDelete={(item) => setConfirmDelete(item)}
            />
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(confirmDelete)}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('deleteDialogTitle')}</DialogTitle>
            <DialogDescription>
              {t('deleteDialogDesc', {
                fileName: confirmDelete?.fileName ?? '',
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (!confirmDelete) return;
                deleteMutation.mutate(confirmDelete.id, {
                  onSuccess: () => setConfirmDelete(null),
                });
              }}
            >
              {t('deleteConfirmBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
