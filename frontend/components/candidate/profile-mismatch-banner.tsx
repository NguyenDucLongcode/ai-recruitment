'use client';

import { AlertTriangle, Loader2, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCreateSkill, useSkills } from '@/lib/hooks/use-candidate';
import type { ProfileMismatch } from '@/lib/types/candidate';

/**
 * Banner cảnh báo chênh lệch kỹ năng giữa CV và Hồ sơ ứng viên (Mức 2):
 * - So khớp trực tiếp với danh sách kỹ năng hiện tại trong hồ sơ (`useSkills`) để khi người dùng bấm
 *   "+ Thêm vào hồ sơ", kỹ năng vừa thêm biến mất ngay khỏi danh sách thiếu.
 * - Hỗ trợ "Thêm tất cả" để thêm lần lượt toàn bộ `missingInProfile`.
 * - KHÔNG tự động ghi đè hồ sơ và KHÔNG xóa `extraInProfile` (chỉ cảnh báo thông tin).
 */
export function ProfileMismatchBanner({
  mismatch,
}: {
  mismatch?: ProfileMismatch | null;
}) {
  const t = useTranslations('ai');
  const { data: currentSkills = [] } = useSkills();
  const createSkill = useCreateSkill();
  const [addingAll, setAddingAll] = useState(false);

  const currentSkillSet = useMemo(
    () => new Set(currentSkills.map((s) => s.name.trim().toLowerCase())),
    [currentSkills],
  );

  // Lọc động những kỹ năng vẫn còn thiếu so với hồ sơ hiện tại
  const remainingMissing = useMemo(
    () =>
      (mismatch?.missingInProfile ?? []).filter(
        (skill) => !currentSkillSet.has(skill.trim().toLowerCase()),
      ),
    [mismatch?.missingInProfile, currentSkillSet],
  );

  const extraInProfile = mismatch?.extraInProfile ?? [];

  if (remainingMissing.length === 0 && extraInProfile.length === 0) {
    return null;
  }

  const handleAddSingle = (skillName: string) => {
    createSkill.mutate({ name: skillName, level: 'Intermediate' });
  };

  const handleAddAll = async () => {
    if (remainingMissing.length === 0 || addingAll) return;
    setAddingAll(true);
    let addedCount = 0;
    try {
      for (const skillName of remainingMissing) {
        await createSkill.mutateAsync({
          name: skillName,
          level: 'Intermediate',
        });
        addedCount += 1;
      }
      toast.success(t('addedAllSuccess', { count: addedCount }));
    } finally {
      setAddingAll(false);
    }
  };

  return (
    <Card className="border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{t('mismatchTitle')}</span>
          </CardTitle>

          {remainingMissing.length > 1 && (
            <Button
              size="sm"
              variant="outline"
              disabled={addingAll || createSkill.isPending}
              onClick={handleAddAll}
              className="border-amber-400 bg-background/80 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-100"
            >
              {addingAll ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-3.5 w-3.5" />
              )}
              {t('addAllToProfileBtn', { count: remainingMissing.length })}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-sm">
        {remainingMissing.length > 0 && (
          <div className="space-y-2">
            <p className="text-amber-900 dark:text-amber-200">
              {t('mismatchMissingDesc', {
                skills: remainingMissing.join(', '),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              {remainingMissing.map((skill) => (
                <Button
                  key={skill}
                  size="sm"
                  variant="secondary"
                  disabled={addingAll || createSkill.isPending}
                  onClick={() => handleAddSingle(skill)}
                  className="h-7 gap-1 bg-background/90 text-xs hover:bg-background"
                >
                  <span>{skill}</span>
                  <span className="font-semibold text-primary">
                    {t('addToProfileBtn')}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        )}

        {extraInProfile.length > 0 && (
          <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
            {t('mismatchExtraDesc', { skills: extraInProfile.join(', ') })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
