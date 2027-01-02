'use client';

import {
  Building2,
  Loader2,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  useAddCompanyRecruiter,
  useCompanyRecruiters,
  useCreateCompany,
  useMyCompany,
  useRemoveCompanyRecruiter,
  useUpdateCompany,
  useUploadCompanyLogo,
} from '@/lib/hooks/use-company';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { CompanyVerificationStatus } from '@/lib/types/company';

const COMPANY_STATUS_CLASS: Record<CompanyVerificationStatus, string> = {
  PENDING:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  VERIFIED:
    'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  REJECTED:
    'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

/**
 * Trang quản lý Doanh nghiệp cho Recruiter (/recruiter/company):
 * - Nếu chưa có company: hiển thị form đăng ký doanh nghiệp mới (trạng thái PENDING).
 * - Nếu đã có: hiển thị badge trạng thái xác minh, form cập nhật thông tin, upload logo và quản lý thành viên recruiter.
 */
export default function RecruiterCompanyPage() {
  const t = useTranslations('recruiter');
  const tStatus = useTranslations('status.company');
  const tCommon = useTranslations('common');

  const currentUser = useAuthStore((s) => s.user);
  const { data: company, isLoading } = useMyCompany();
  const createCompany = useCreateCompany();
  const updateCompany = useUpdateCompany();
  const uploadLogo = useUploadCompanyLogo();
  const { data: recruiters = [] } = useCompanyRecruiters(company?.id);
  const addRecruiter = useAddCompanyRecruiter();
  const removeRecruiter = useRemoveCompanyRecruiter();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Lưu các field user đã chỉnh sửa cục bộ; giá trị hiển thị fallback về dữ liệu company để không cần setState trong useEffect
  const [draft, setDraft] = useState<{
    name?: string;
    description?: string;
    address?: string;
    contactEmail?: string;
  }>({});
  const name = draft.name ?? company?.name ?? '';
  const description = draft.description ?? company?.description ?? '';
  const address = draft.address ?? company?.address ?? '';
  const contactEmail = draft.contactEmail ?? company?.contactEmail ?? '';

  const setName = (v: string) => setDraft((prev) => ({ ...prev, name: v }));
  const setDescription = (v: string) =>
    setDraft((prev) => ({ ...prev, description: v }));
  const setAddress = (v: string) =>
    setDraft((prev) => ({ ...prev, address: v }));
  const setContactEmail = (v: string) =>
    setDraft((prev) => ({ ...prev, contactEmail: v }));

  const [inviteEmail, setInviteEmail] = useState('');
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const logoError = Boolean(company?.logoUrl && failedLogoUrl === company.logoUrl);
  const setLogoError = (err: boolean) =>
    setFailedLogoUrl(err ? (company?.logoUrl ?? '__err__') : null);

  const resolveLogoUrl = (url?: string | null, companyId?: string) => {
    if (!url || !companyId) return null;
    if (url.startsWith('/api/companies/')) {
      return url.replace('/api/companies/', '/api/bff/companies/');
    }
    if (url.startsWith('/uploads/')) {
      return `/api/bff/companies/${companyId}/logo`;
    }
    return url;
  };

  const handleSelectLogo = (file?: File | null) => {
    if (!file || !company) return;
    const lower = file.name.toLowerCase();
    const validExt =
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg');
    if (!validExt) {
      toast.error(t('logoInvalidFormat'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t('logoTooLarge'));
      return;
    }
    setLogoError(false);
    uploadLogo.mutate({ id: company.id, file });
  };

  const companyInitials = (company?.name ?? 'CO')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const resolvedLogoSrc = resolveLogoUrl(company?.logoUrl, company?.id);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  // Trường hợp recruiter chưa thuộc doanh nghiệp nào -> form đăng ký mới
  if (!company) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('registerCompanyTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('registerCompanyDesc')}
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim()) return;
                createCompany.mutate({
                  name: name.trim(),
                  description: description.trim() || undefined,
                  address: address.trim() || undefined,
                  contactEmail: contactEmail.trim() || undefined,
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label>{t('companyName')}</Label>
                <Input
                  required
                  placeholder={t('companyNamePlaceholder')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('companyAddress')}</Label>
                  <Input
                    placeholder={t('companyAddressPlaceholder')}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('companyEmail')}</Label>
                  <Input
                    type="email"
                    placeholder={t('companyEmailPlaceholder')}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{t('companyDesc')}</Label>
                <Textarea
                  rows={4}
                  placeholder={t('companyDescPlaceholder')}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={createCompany.isPending}>
                {createCompany.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t('createCompanyBtn')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('companyPageTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('companyPageSubtitle')}
          </p>
        </div>
        <Badge
          variant="outline"
          className={COMPANY_STATUS_CLASS[company.verificationStatus]}
        >
          {tStatus(company.verificationStatus)}
        </Badge>
      </div>

      {company.verificationStatus === 'REJECTED' && company.rejectedReason && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
          {t('rejectedReason', { reason: company.rejectedReason })}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Form cập nhật thông tin & Logo */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              <span>{company.name}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-border bg-primary/10 text-primary font-bold text-lg">
                {resolvedLogoSrc && !logoError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolvedLogoSrc}
                    alt={company.name}
                    onError={() => setLogoError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{companyInitials}</span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => {
                  handleSelectLogo(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadLogo.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadLogo.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                {t('uploadLogoBtn')}
              </Button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateCompany.mutate({
                  id: company.id,
                  payload: {
                    name: name.trim(),
                    description: description.trim() || undefined,
                    address: address.trim() || undefined,
                    contactEmail: contactEmail.trim() || undefined,
                  },
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label>{t('companyName')}</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('companyAddress')}</Label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('companyEmail')}</Label>
                  <Input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{t('companyDesc')}</Label>
                <Textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={updateCompany.isPending}>
                {updateCompany.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {tCommon('save')}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Quản lý thành viên Recruiter thuộc công ty */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              <span>{t('recruitersTitle')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inviteEmail.trim()) return;
                addRecruiter.mutate(
                  { companyId: company.id, email: inviteEmail.trim() },
                  { onSuccess: () => setInviteEmail('') },
                );
              }}
              className="flex gap-2"
            >
              <Input
                type="email"
                placeholder={t('addRecruiterPlaceholder')}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                disabled={addRecruiter.isPending}
                aria-label={t('addRecruiterBtn')}
              >
                <UserPlus className="h-4 w-4" />
              </Button>
            </form>

            <div className="space-y-2">
              {recruiters.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <span className="truncate">{member.user.email}</span>
                  {member.userId !== currentUser?.id && recruiters.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={tCommon('delete')}
                      className="text-destructive"
                      onClick={() =>
                        removeRecruiter.mutate({
                          companyId: company.id,
                          userId: member.userId,
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
