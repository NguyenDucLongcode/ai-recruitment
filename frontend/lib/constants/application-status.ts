import type { ApplicationStatus } from '@/lib/types/application';

export interface StatusMeta {
  /** Key trong namespace `status.application` của next-intl để dịch tự động theo locale. */
  labelKey: ApplicationStatus;
  className: string;
}

/**
 * Ánh xạ 8 trạng thái đơn ứng tuyển sang key i18n và màu badge chuẩn (hỗ trợ dark/light).
 */
export const APPLICATION_STATUS_META: Record<ApplicationStatus, StatusMeta> = {
  SUBMITTED: {
    labelKey: 'SUBMITTED',
    className:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  REVIEWING: {
    labelKey: 'REVIEWING',
    className:
      'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  },
  SHORTLISTED: {
    labelKey: 'SHORTLISTED',
    className:
      'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  },
  INTERVIEW: {
    labelKey: 'INTERVIEW',
    className:
      'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
  },
  OFFERED: {
    labelKey: 'OFFERED',
    className:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  HIRED: {
    labelKey: 'HIRED',
    className:
      'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  REJECTED: {
    labelKey: 'REJECTED',
    className:
      'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  WITHDRAWN: {
    labelKey: 'WITHDRAWN',
    className:
      'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  },
};
