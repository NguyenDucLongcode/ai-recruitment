'use client';

import { ExternalLink, MapPin, Video } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { buttonVariants } from '@/components/ui/button';

const URL_REGEX = /(https?:\/\/[^\s<>"')]+)/gi;

/**
 * Tách văn bản có chứa URL http(s) thành các đoạn text và thẻ `<a href=... target="_blank" rel="noopener noreferrer">`
 * để người dùng có thể bấm trực tiếp vào link Google Meet, Zoom hoặc đường dẫn trong thông báo / ghi chú.
 */
export function renderTextWithLinks(text: string) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-2 hover:text-primary/80 break-all"
        >
          <span>{part}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

/**
 * Hiển thị địa điểm phỏng vấn chuyên nghiệp:
 * - Nếu là URL (`http://` hoặc `https://`) -> render nút "Tham gia họp trực tuyến" mở tab mới.
 * - Nếu là địa chỉ vật lý -> render icon MapPin kèm "Địa điểm: <địa chỉ>" (vẫn nhận diện URL nếu lẫn trong chuỗi).
 */
export function InterviewLocation({ location }: { location?: string | null }) {
  const tApp = useTranslations('application');

  if (!location || !location.trim()) return null;
  const trimmed = location.trim();
  const isDirectUrl = /^https?:\/\/\S+$/i.test(trimmed);

  if (isDirectUrl) {
    return (
      <div className="pt-1">
        <a
          href={trimmed}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: 'outline',
            size: 'sm',
            className: 'h-7 gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/10',
          })}
        >
          <Video className="h-3.5 w-3.5" />
          <span>{tApp('joinOnlineMeeting')}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    );
  }

  return (
    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{renderTextWithLinks(tApp('interviewLocation', { location: trimmed }))}</span>
    </p>
  );
}
