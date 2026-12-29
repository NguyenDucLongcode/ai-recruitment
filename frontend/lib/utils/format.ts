import { format } from 'date-fns';
import { enUS, vi } from 'date-fns/locale';

export type DateLocale = 'vi' | 'en';

/**
 * Định dạng ngày giờ theo ngôn ngữ hiện tại:
 * - Tiếng Việt (`vi`): dd/MM/yyyy HH:mm
 * - Tiếng Anh (`en`): MM/dd/yyyy HH:mm
 */
export function formatDateTime(
  value?: string | Date | null,
  locale: string = 'vi',
): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';

  const isEn = locale === 'en';
  return format(date, isEn ? 'MM/dd/yyyy HH:mm' : 'dd/MM/yyyy HH:mm', {
    locale: isEn ? enUS : vi,
  });
}

/**
 * Định dạng ngày ngắn theo ngôn ngữ hiện tại:
 * - Tiếng Việt (`vi`): dd/MM/yyyy
 * - Tiếng Anh (`en`): MM/dd/yyyy
 */
export function formatDate(
  value?: string | Date | null,
  locale: string = 'vi',
): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';

  const isEn = locale === 'en';
  return format(date, isEn ? 'MM/dd/yyyy' : 'dd/MM/yyyy', {
    locale: isEn ? enUS : vi,
  });
}

/** Định dạng khoảng lương hiển thị gọn cho card việc làm theo ngôn ngữ. */
export function formatSalary(
  min?: string | number | null,
  max?: string | number | null,
  locale: string = 'vi',
): string {
  const nMin = min !== null && min !== undefined ? Number(min) : null;
  const nMax = max !== null && max !== undefined ? Number(max) : null;
  const isEn = locale === 'en';

  if (nMin === null && nMax === null) {
    return isEn ? 'Negotiable' : 'Thỏa thuận';
  }

  const fmt = (n: number) =>
    n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)} ${isEn ? 'M' : 'triệu'}`
      : `$${n.toLocaleString('en-US')}`;

  if (nMin !== null && nMax !== null) return `${fmt(nMin)} – ${fmt(nMax)}`;
  if (nMin !== null) return `${isEn ? 'From' : 'Từ'} ${fmt(nMin)}`;
  return `${isEn ? 'Up to' : 'Tối đa'} ${fmt(nMax!)}`;
}

/** Định dạng dung lượng file sang KB / MB. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
