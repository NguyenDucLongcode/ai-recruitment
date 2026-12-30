'use client';

import { Bell, CheckCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { renderTextWithLinks } from '@/components/shared/rich-text-links';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
} from '@/lib/hooks/use-notification';
import { cn } from '@/lib/utils';
import { formatDateTime } from '@/lib/utils/format';

/**
 * Trang Thông báo cho Recruiter (/recruiter/notifications).
 */
export default function RecruiterNotificationsPage() {
  const locale = useLocale();
  const t = useTranslations('notification');
  const { data, isLoading } = useNotifications(1, 30);
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{t('title')}</h2>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={
            markAllRead.isPending || (data?.meta.unreadCount ?? 0) === 0
          }
          onClick={() => markAllRead.mutate()}
        >
          <CheckCheck className="mr-2 h-4 w-4" />
          {t('markAllBtn')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {t('empty')}
        </Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((item) => (
            <Card
              key={item.id}
              onClick={() => {
                if (!item.isRead) markRead.mutate(item.id);
              }}
              className={cn(
                'cursor-pointer transition-colors hover:bg-muted/50',
                !item.isRead && 'border-primary/40 bg-primary/5',
              )}
            >
              <CardContent className="flex items-start justify-between gap-4 py-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{item.title}</p>
                      {!item.isRead && (
                        <Badge className="text-[10px]">{t('newBadge')}</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {renderTextWithLinks(item.content)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(item.createdAt, locale)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
