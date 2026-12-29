'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Award,
  Briefcase,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  useCandidateProfile,
  useCertificates,
  useCreateCertificate,
  useCreateEducation,
  useCreateExperience,
  useCreateProject,
  useCreateSkill,
  useDeleteCertificate,
  useDeleteEducation,
  useDeleteExperience,
  useDeleteProject,
  useDeleteSkill,
  useEducations,
  useExperiences,
  useProjects,
  useSkills,
  useUpdateCandidateProfile,
  useUpdateCertificate,
  useUpdateEducation,
  useUpdateExperience,
  useUpdateProject,
  useUpdateSkill,
} from '@/lib/hooks/use-candidate';
import type {
  CandidateCertificate,
  CandidateEducation,
  CandidateExperience,
  CandidateProject,
  CandidateSkill,
  SkillLevel,
} from '@/lib/types/candidate';
import { formatDate } from '@/lib/utils/format';
import {
  createCertificateSchema,
  createEducationSchema,
  createExperienceSchema,
  createProjectSchema,
  skillSchema,
  updateProfileSchema,
  type CertificateFormValues,
  type EducationFormValues,
  type ExperienceFormValues,
  type ProjectFormValues,
  type SkillFormValues,
  type UpdateProfileFormValues,
} from '@/lib/validators/candidate.schema';

const toMonthInput = (iso?: string | null) => (iso ? iso.slice(0, 7) : '');

/**
 * Trang Quản lý Hồ sơ Ứng viên gồm 6 tab:
 * Thông tin chung, Kỹ năng, Kinh nghiệm, Học vấn, Chứng chỉ và Dự án cá nhân.
 * Toàn bộ nhãn, nút, dialog và thông báo lỗi validate đều đi qua next-intl (vi/en).
 */
export default function CandidateProfilePage() {
  const locale = useLocale();
  const t = useTranslations('profile');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  const { data: profile } = useCandidateProfile();
  const updateProfile = useUpdateCandidateProfile();

  const { data: skills = [] } = useSkills();
  const createSkill = useCreateSkill();
  const updateSkill = useUpdateSkill();
  const deleteSkill = useDeleteSkill();

  const { data: experiences = [] } = useExperiences();
  const createExp = useCreateExperience();
  const updateExp = useUpdateExperience();
  const deleteExp = useDeleteExperience();

  const { data: educations = [] } = useEducations();
  const createEdu = useCreateEducation();
  const updateEdu = useUpdateEducation();
  const deleteEdu = useDeleteEducation();

  const { data: certificates = [] } = useCertificates();
  const createCert = useCreateCertificate();
  const updateCert = useUpdateCertificate();
  const deleteCert = useDeleteCertificate();

  const { data: projects = [] } = useProjects();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  // Dialog states
  const [skillModal, setSkillModal] = useState<{
    open: boolean;
    editing?: CandidateSkill;
  }>({ open: false });
  const [expModal, setExpModal] = useState<{
    open: boolean;
    editing?: CandidateExperience;
  }>({ open: false });
  const [eduModal, setEduModal] = useState<{
    open: boolean;
    editing?: CandidateEducation;
  }>({ open: false });
  const [certModal, setCertModal] = useState<{
    open: boolean;
    editing?: CandidateCertificate;
  }>({ open: false });
  const [projectModal, setProjectModal] = useState<{
    open: boolean;
    editing?: CandidateProject;
  }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<{
    onConfirm: () => void;
  } | null>(null);

  // Schemas đa ngôn ngữ theo locale hiện tại
  const expSchema = useMemo(
    () => createExperienceSchema((key) => tVal(key)),
    [tVal],
  );
  const eduSchema = useMemo(
    () => createEducationSchema((key) => tVal(key)),
    [tVal],
  );
  const certSchema = useMemo(
    () => createCertificateSchema((key) => tVal(key)),
    [tVal],
  );
  const projSchema = useMemo(
    () => createProjectSchema((key) => tVal(key)),
    [tVal],
  );

  const SKILL_LEVELS: SkillLevel[] = [
    'Beginner',
    'Intermediate',
    'Advanced',
    'Expert',
  ];

  // Form Profile
  const profileForm = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { fullName: '', phone: '', title: '', summary: '' },
  });

  useEffect(() => {
    if (profile) {
      profileForm.reset({
        fullName: profile.fullName ?? '',
        phone: profile.phone ?? '',
        title: profile.title ?? '',
        summary: profile.summary ?? '',
      });
    }
  }, [profile, profileForm]);

  // Form Skill
  const skillForm = useForm<SkillFormValues>({
    resolver: zodResolver(skillSchema),
    defaultValues: { name: '', level: 'Intermediate' },
  });

  // Form Experience
  const expForm = useForm<ExperienceFormValues>({
    resolver: zodResolver(expSchema),
    defaultValues: {
      companyName: '',
      position: '',
      startDate: '',
      endDate: '',
      description: '',
    },
  });

  // Form Education
  const eduForm = useForm<EducationFormValues>({
    resolver: zodResolver(eduSchema),
    defaultValues: {
      school: '',
      degree: '',
      major: '',
      startDate: '',
      endDate: '',
    },
  });

  // Form Certificate
  const certForm = useForm<CertificateFormValues>({
    resolver: zodResolver(certSchema),
    defaultValues: { name: '', issuer: '', issuedAt: '' },
  });

  // Form Project
  const projectForm = useForm<ProjectFormValues>({
    resolver: zodResolver(projSchema),
    defaultValues: {
      name: '',
      role: '',
      description: '',
      technologies: '',
      link: '',
      startDate: '',
      endDate: '',
    },
  });

  const openSkillDialog = (editing?: CandidateSkill) => {
    skillForm.reset({
      name: editing?.name ?? '',
      level: (editing?.level as SkillLevel) ?? 'Intermediate',
    });
    setSkillModal({ open: true, editing });
  };

  const openExpDialog = (editing?: CandidateExperience) => {
    expForm.reset({
      companyName: editing?.companyName ?? '',
      position: editing?.position ?? '',
      startDate: toMonthInput(editing?.startDate),
      endDate: toMonthInput(editing?.endDate),
      description: editing?.description ?? '',
    });
    setExpModal({ open: true, editing });
  };

  const openEduDialog = (editing?: CandidateEducation) => {
    eduForm.reset({
      school: editing?.school ?? '',
      degree: editing?.degree ?? '',
      major: editing?.major ?? '',
      startDate: toMonthInput(editing?.startDate),
      endDate: toMonthInput(editing?.endDate),
    });
    setEduModal({ open: true, editing });
  };

  const openCertDialog = (editing?: CandidateCertificate) => {
    certForm.reset({
      name: editing?.name ?? '',
      issuer: editing?.issuer ?? '',
      issuedAt: editing?.issuedAt ? editing.issuedAt.slice(0, 10) : '',
    });
    setCertModal({ open: true, editing });
  };

  const openProjectDialog = (editing?: CandidateProject) => {
    projectForm.reset({
      name: editing?.name ?? '',
      role: editing?.role ?? '',
      description: editing?.description ?? '',
      technologies: editing?.technologies ?? '',
      link: editing?.link ?? '',
      startDate: toMonthInput(editing?.startDate),
      endDate: toMonthInput(editing?.endDate),
    });
    setProjectModal({ open: true, editing });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t('pageTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('pageSubtitle')}</p>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="general" className="gap-1.5">
            <User className="h-4 w-4" />
            {t('tabGeneral')}
          </TabsTrigger>
          <TabsTrigger value="skills" className="gap-1.5">
            <Wrench className="h-4 w-4" />
            {t('tabSkills')} ({skills.length})
          </TabsTrigger>
          <TabsTrigger value="experiences" className="gap-1.5">
            <Briefcase className="h-4 w-4" />
            {t('tabExperiences')} ({experiences.length})
          </TabsTrigger>
          <TabsTrigger value="educations" className="gap-1.5">
            <GraduationCap className="h-4 w-4" />
            {t('tabEducations')} ({educations.length})
          </TabsTrigger>
          <TabsTrigger value="certificates" className="gap-1.5">
            <Award className="h-4 w-4" />
            {t('tabCertificates')} ({certificates.length})
          </TabsTrigger>
          <TabsTrigger value="projects" className="gap-1.5">
            <FolderGit2 className="h-4 w-4" />
            {t('tabProjects')} ({projects.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: THÔNG TIN CHUNG */}
        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>{t('generalTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={profileForm.handleSubmit((v) =>
                  updateProfile.mutate(v),
                )}
                className="grid gap-4 sm:grid-cols-2"
              >
                <div className="space-y-1.5">
                  <Label>{t('fullName')}</Label>
                  <Input
                    placeholder={t('fullNamePlaceholder')}
                    {...profileForm.register('fullName')}
                  />
                  {profileForm.formState.errors.fullName && (
                    <p className="text-xs text-destructive">
                      {profileForm.formState.errors.fullName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>{t('phone')}</Label>
                  <Input
                    placeholder={t('phonePlaceholder')}
                    {...profileForm.register('phone')}
                  />
                  {profileForm.formState.errors.phone && (
                    <p className="text-xs text-destructive">
                      {profileForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t('jobTitle')}</Label>
                  <Input
                    placeholder={t('jobTitlePlaceholder')}
                    {...profileForm.register('title')}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t('summary')}</Label>
                  <Textarea
                    rows={4}
                    placeholder={t('summaryPlaceholder')}
                    {...profileForm.register('summary')}
                  />
                </div>

                <div className="sm:col-span-2">
                  <Button type="submit" disabled={updateProfile.isPending}>
                    {updateProfile.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {t('saveProfile')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: KỸ NĂNG */}
        <TabsContent value="skills">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('skillsTitle')}</CardTitle>
              <Button size="sm" onClick={() => openSkillDialog()}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('addSkill')}
              </Button>
            </CardHeader>
            <CardContent>
              {skills.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('emptySkills')}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {skills.map((skill) => (
                    <div
                      key={skill.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
                    >
                      <span className="font-medium">{skill.name}</span>
                      {skill.level && (
                        <Badge variant="secondary" className="text-xs">
                          {SKILL_LEVELS.includes(skill.level as SkillLevel)
                            ? tVal(`skillLevel.${skill.level as SkillLevel}`)
                            : skill.level}
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => openSkillDialog(skill)}
                        aria-label={tCommon('edit')}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            onConfirm: () => deleteSkill.mutate(skill.id),
                          })
                        }
                        aria-label={tCommon('delete')}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: KINH NGHIỆM */}
        <TabsContent value="experiences">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('experiencesTitle')}</CardTitle>
              <Button size="sm" onClick={() => openExpDialog()}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('addExperience')}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {experiences.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('emptyExperiences')}
                </p>
              ) : (
                experiences.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">{exp.position}</p>
                      <p className="text-sm text-primary">{exp.companyName}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(exp.startDate, locale)} →{' '}
                        {exp.endDate
                          ? formatDate(exp.endDate, locale)
                          : tCommon('present')}
                      </p>
                      {exp.description && (
                        <p className="text-sm text-muted-foreground">
                          {exp.description}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tCommon('edit')}
                        onClick={() => openExpDialog(exp)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tCommon('delete')}
                        className="text-destructive"
                        onClick={() =>
                          setDeleteTarget({
                            onConfirm: () => deleteExp.mutate(exp.id),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: HỌC VẤN */}
        <TabsContent value="educations">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('educationsTitle')}</CardTitle>
              <Button size="sm" onClick={() => openEduDialog()}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('addEducation')}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {educations.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('emptyEducations')}
                </p>
              ) : (
                educations.map((edu) => (
                  <div
                    key={edu.id}
                    className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">{edu.school}</p>
                      <p className="text-sm text-primary">
                        {edu.degree}
                        {edu.major ? ` — ${edu.major}` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(edu.startDate, locale)} →{' '}
                        {edu.endDate
                          ? formatDate(edu.endDate, locale)
                          : tCommon('present')}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tCommon('edit')}
                        onClick={() => openEduDialog(edu)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tCommon('delete')}
                        className="text-destructive"
                        onClick={() =>
                          setDeleteTarget({
                            onConfirm: () => deleteEdu.mutate(edu.id),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: CHỨNG CHỈ */}
        <TabsContent value="certificates">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('certificatesTitle')}</CardTitle>
              <Button size="sm" onClick={() => openCertDialog()}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('addCertificate')}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {certificates.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('emptyCertificates')}
                </p>
              ) : (
                certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">{cert.name}</p>
                      {cert.issuer && (
                        <p className="text-sm text-primary">{cert.issuer}</p>
                      )}
                      {cert.issuedAt && (
                        <p className="text-xs text-muted-foreground">
                          {t('issuedAtLabel', {
                            date: formatDate(cert.issuedAt, locale),
                          })}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tCommon('edit')}
                        onClick={() => openCertDialog(cert)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={tCommon('delete')}
                        className="text-destructive"
                        onClick={() =>
                          setDeleteTarget({
                            onConfirm: () => deleteCert.mutate(cert.id),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 6: DỰ ÁN CÁ NHÂN */}
        <TabsContent value="projects">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t('projectsTitle')}</CardTitle>
              <Button size="sm" onClick={() => openProjectDialog()}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('addProject')}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {projects.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('emptyProjects')}
                </p>
              ) : (
                projects.map((proj) => {
                  const techs = (proj.technologies ?? '')
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);

                  return (
                    <div
                      key={proj.id}
                      className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{proj.name}</p>
                          {proj.link && (
                            <a
                              href={proj.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              {t('viewProject')}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>

                        {proj.role && (
                          <p className="text-sm text-primary">{proj.role}</p>
                        )}

                        {(proj.startDate || proj.endDate) && (
                          <p className="text-xs text-muted-foreground">
                            {proj.startDate
                              ? formatDate(proj.startDate, locale)
                              : '—'}{' '}
                            →{' '}
                            {proj.endDate
                              ? formatDate(proj.endDate, locale)
                              : tCommon('present')}
                          </p>
                        )}

                        {proj.description && (
                          <p className="text-sm text-muted-foreground">
                            {proj.description}
                          </p>
                        )}

                        {techs.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {techs.map((tech, idx) => (
                              <Badge
                                key={idx}
                                variant="secondary"
                                className="text-xs"
                              >
                                {tech}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={tCommon('edit')}
                          onClick={() => openProjectDialog(proj)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={tCommon('delete')}
                          className="text-destructive"
                          onClick={() =>
                            setDeleteTarget({
                              onConfirm: () => deleteProject.mutate(proj.id),
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Skill */}
      <Dialog
        open={skillModal.open}
        onOpenChange={(open) => setSkillModal({ open })}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {skillModal.editing ? t('editSkill') : t('addSkill')}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={skillForm.handleSubmit((values) => {
              if (skillModal.editing) {
                updateSkill.mutate(
                  { id: skillModal.editing.id, values },
                  { onSuccess: () => setSkillModal({ open: false }) },
                );
              } else {
                createSkill.mutate(values, {
                  onSuccess: () => setSkillModal({ open: false }),
                });
              }
            })}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>{t('skillName')}</Label>
              <Input
                placeholder={t('skillNamePlaceholder')}
                {...skillForm.register('name')}
              />
              {skillForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {skillForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t('skillLevel')}</Label>
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                {...skillForm.register('level')}
              >
                {SKILL_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {tVal(`skillLevel.${lvl}`)}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSkillModal({ open: false })}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createSkill.isPending || updateSkill.isPending}
              >
                {tCommon('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Experience */}
      <Dialog
        open={expModal.open}
        onOpenChange={(open) => setExpModal({ open })}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {expModal.editing ? t('editExperience') : t('addExperience')}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={expForm.handleSubmit((values) => {
              if (expModal.editing) {
                updateExp.mutate(
                  { id: expModal.editing.id, values },
                  { onSuccess: () => setExpModal({ open: false }) },
                );
              } else {
                createExp.mutate(values, {
                  onSuccess: () => setExpModal({ open: false }),
                });
              }
            })}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>{t('companyName')}</Label>
              <Input
                placeholder={t('companyPlaceholder')}
                {...expForm.register('companyName')}
              />
              {expForm.formState.errors.companyName && (
                <p className="text-xs text-destructive">
                  {expForm.formState.errors.companyName.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t('position')}</Label>
              <Input
                placeholder={t('positionPlaceholder')}
                {...expForm.register('position')}
              />
              {expForm.formState.errors.position && (
                <p className="text-xs text-destructive">
                  {expForm.formState.errors.position.message}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="whitespace-nowrap">{t('startDateShort')}</Label>
                <Input
                  placeholder={t('monthPlaceholder')}
                  {...expForm.register('startDate')}
                />
                {expForm.formState.errors.startDate && (
                  <p className="text-xs text-destructive">
                    {expForm.formState.errors.startDate.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="whitespace-nowrap">{t('endDateShort')}</Label>
                <Input
                  placeholder={t('monthPlaceholder')}
                  {...expForm.register('endDate')}
                />
                {expForm.formState.errors.endDate && (
                  <p className="text-xs text-destructive">
                    {expForm.formState.errors.endDate.message}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t('description')}</Label>
              <Textarea
                rows={3}
                placeholder={t('descriptionPlaceholder')}
                {...expForm.register('description')}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setExpModal({ open: false })}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createExp.isPending || updateExp.isPending}
              >
                {tCommon('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Education */}
      <Dialog
        open={eduModal.open}
        onOpenChange={(open) => setEduModal({ open })}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {eduModal.editing ? t('editEducation') : t('addEducation')}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={eduForm.handleSubmit((values) => {
              if (eduModal.editing) {
                updateEdu.mutate(
                  { id: eduModal.editing.id, values },
                  { onSuccess: () => setEduModal({ open: false }) },
                );
              } else {
                createEdu.mutate(values, {
                  onSuccess: () => setEduModal({ open: false }),
                });
              }
            })}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>{t('school')}</Label>
              <Input
                placeholder={t('schoolPlaceholder')}
                {...eduForm.register('school')}
              />
              {eduForm.formState.errors.school && (
                <p className="text-xs text-destructive">
                  {eduForm.formState.errors.school.message}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('degree')}</Label>
                <Input
                  placeholder={t('degreePlaceholder')}
                  {...eduForm.register('degree')}
                />
                {eduForm.formState.errors.degree && (
                  <p className="text-xs text-destructive">
                    {eduForm.formState.errors.degree.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>{t('major')}</Label>
                <Input
                  placeholder={t('majorPlaceholder')}
                  {...eduForm.register('major')}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="whitespace-nowrap">{t('startDateShort')}</Label>
                <Input
                  placeholder={t('monthPlaceholder')}
                  {...eduForm.register('startDate')}
                />
                {eduForm.formState.errors.startDate && (
                  <p className="text-xs text-destructive">
                    {eduForm.formState.errors.startDate.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="whitespace-nowrap">{t('endDateShort')}</Label>
                <Input
                  placeholder={t('monthPlaceholder')}
                  {...eduForm.register('endDate')}
                />
                {eduForm.formState.errors.endDate && (
                  <p className="text-xs text-destructive">
                    {eduForm.formState.errors.endDate.message}
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEduModal({ open: false })}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createEdu.isPending || updateEdu.isPending}
              >
                {tCommon('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Certificate */}
      <Dialog
        open={certModal.open}
        onOpenChange={(open) => setCertModal({ open })}
      >
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              {certModal.editing ? t('editCertificate') : t('addCertificate')}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={certForm.handleSubmit((values) => {
              if (certModal.editing) {
                updateCert.mutate(
                  { id: certModal.editing.id, values },
                  { onSuccess: () => setCertModal({ open: false }) },
                );
              } else {
                createCert.mutate(values, {
                  onSuccess: () => setCertModal({ open: false }),
                });
              }
            })}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>{t('certificateName')}</Label>
              <Input
                placeholder={t('certificatePlaceholder')}
                {...certForm.register('name')}
              />
              {certForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {certForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label>{t('issuer')}</Label>
              <Input
                placeholder={t('issuerPlaceholder')}
                {...certForm.register('issuer')}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('issuedAt')}</Label>
              <Input
                placeholder={t('monthPlaceholder')}
                {...certForm.register('issuedAt')}
              />
              {certForm.formState.errors.issuedAt && (
                <p className="text-xs text-destructive">
                  {certForm.formState.errors.issuedAt.message}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCertModal({ open: false })}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createCert.isPending || updateCert.isPending}
              >
                {tCommon('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Project */}
      <Dialog
        open={projectModal.open}
        onOpenChange={(open) => setProjectModal({ open })}
      >
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>
              {projectModal.editing ? t('editProject') : t('addProject')}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={projectForm.handleSubmit((values) => {
              if (projectModal.editing) {
                updateProject.mutate(
                  { id: projectModal.editing.id, values },
                  { onSuccess: () => setProjectModal({ open: false }) },
                );
              } else {
                createProject.mutate(values, {
                  onSuccess: () => setProjectModal({ open: false }),
                });
              }
            })}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>{t('projectName')}</Label>
              <Input
                placeholder={t('projectPlaceholder')}
                {...projectForm.register('name')}
              />
              {projectForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {projectForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('projectRole')}</Label>
                <Input
                  placeholder={t('projectRolePlaceholder')}
                  {...projectForm.register('role')}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('projectTech')}</Label>
                <Input
                  placeholder={t('projectTechPlaceholder')}
                  {...projectForm.register('technologies')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t('projectLink')}</Label>
              <Input
                placeholder={t('projectLinkPlaceholder')}
                {...projectForm.register('link')}
              />
              {projectForm.formState.errors.link && (
                <p className="text-xs text-destructive">
                  {projectForm.formState.errors.link.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="whitespace-nowrap">{t('startDateShort')}</Label>
                <Input
                  placeholder={t('monthPlaceholder')}
                  {...projectForm.register('startDate')}
                />
                {projectForm.formState.errors.startDate && (
                  <p className="text-xs text-destructive">
                    {projectForm.formState.errors.startDate.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="whitespace-nowrap">{t('endDateShort')}</Label>
                <Input
                  placeholder={t('monthPlaceholder')}
                  {...projectForm.register('endDate')}
                />
                {projectForm.formState.errors.endDate && (
                  <p className="text-xs text-destructive">
                    {projectForm.formState.errors.endDate.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label>{t('description')}</Label>
              <Textarea
                rows={3}
                placeholder={t('projectDescPlaceholder')}
                {...projectForm.register('description')}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProjectModal({ open: false })}
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createProject.isPending || updateProject.isPending}
              >
                {tCommon('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Xác nhận xóa dùng chung */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmDeleteTitle')}</DialogTitle>
            <DialogDescription>{t('confirmDeleteDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                deleteTarget?.onConfirm();
                setDeleteTarget(null);
              }}
            >
              {tCommon('delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
