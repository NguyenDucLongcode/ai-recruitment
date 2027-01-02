'use client';

import { ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ROUTES } from '@/lib/constants/routes';
import { useCreateJob } from '@/lib/hooks/use-job';

const EMPLOYMENT_KEYS = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'REMOTE',
  'CONTRACT',
] as const;

/**
 * Trang tạo tin tuyển dụng mới (/recruiter/jobs/new):
 * Tạo tin với trạng thái DRAFT kèm danh sách kỹ năng động (name + isRequired).
 */
export default function RecruiterNewJobPage() {
  const router = useRouter();
  const t = useTranslations('recruiter');
  const tJob = useTranslations('job');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  const createJob = useCreateJob();

  // Dùng lazy initializer để Date.now() chỉ chạy 1 lần lúc mount, tránh lỗi react-hooks/purity khi render
  const [tomorrow] = useState(() =>
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [experienceRequired, setExperienceRequired] = useState('');
  const [deadline, setDeadline] = useState('');
  const [deadlineError, setDeadlineError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState<Array<{ name: string; isRequired: boolean }>>([
    { name: '', isRequired: true },
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (deadline && new Date(deadline) <= new Date()) {
      setDeadlineError(tVal('deadlineMustBeFuture'));
      return;
    }
    setDeadlineError(null);
    const validSkills = skills
      .filter((s) => s.name.trim())
      .map((s) => ({ name: s.name.trim(), isRequired: s.isRequired }));

    createJob.mutate(
      {
        title: title.trim(),
        location: location.trim(),
        employmentType,
        salaryMin: salaryMin ? Number(salaryMin) : undefined,
        salaryMax: salaryMax ? Number(salaryMax) : undefined,
        experienceRequired: experienceRequired
          ? Number(experienceRequired)
          : undefined,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        description: description.trim(),
        skills: validSkills.length > 0 ? validSkills : undefined,
      },
      {
        onSuccess: (created) => {
          router.push(`${ROUTES.RECRUITER.JOBS}/${created.id}`);
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href={ROUTES.RECRUITER.JOBS}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tCommon('back')}
      </Link>

      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          {t('newJobTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('newJobSubtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('jobDescLabel')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t('jobTitleLabel')}</Label>
              <Input
                required
                placeholder={t('jobTitlePlaceholder')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('jobLocationLabel')}</Label>
                <Input
                  required
                  placeholder={t('jobLocationPlaceholder')}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('jobTypeLabel')}</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                >
                  {EMPLOYMENT_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {tJob(`employmentTypes.${key}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t('jobSalaryMin')}</Label>
                <Input
                  type="number"
                  min={0}
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('jobSalaryMax')}</Label>
                <Input
                  type="number"
                  min={0}
                  value={salaryMax}
                  onChange={(e) => setSalaryMax(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('jobExpLabel')}</Label>
                <Input
                  type="number"
                  min={0}
                  value={experienceRequired}
                  onChange={(e) => setExperienceRequired(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t('jobDeadlineLabel')}</Label>
              <Input
                type="date"
                min={tomorrow}
                value={deadline}
                onChange={(e) => {
                  setDeadline(e.target.value);
                  if (deadlineError) setDeadlineError(null);
                }}
              />
              {deadlineError && (
                <p className="text-xs text-destructive">{deadlineError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>{t('jobDescLabel')}</Label>
              <Textarea
                required
                rows={6}
                placeholder={t('jobDescPlaceholder')}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>{t('jobSkillsLabel')}</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSkills((prev) => [
                      ...prev,
                      { name: '', isRequired: true },
                    ])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  {t('addSkillRow')}
                </Button>
              </div>

              <div className="space-y-2">
                {skills.map((skill, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      placeholder={t('skillNamePlaceholder')}
                      value={skill.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSkills((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: val } : item,
                          ),
                        );
                      }}
                    />
                    <label className="flex shrink-0 items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={skill.isRequired}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSkills((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, isRequired: checked }
                                : item,
                            ),
                          );
                        }}
                      />
                      <span>{t('requiredSkill')}</span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive"
                      onClick={() =>
                        setSkills((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="submit" disabled={createJob.isPending}>
                {createJob.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {tCommon('save')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
