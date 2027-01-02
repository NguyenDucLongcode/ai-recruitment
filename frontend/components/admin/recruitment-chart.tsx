'use client';

import { useLocale, useTranslations } from 'next-intl';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate } from '@/lib/utils/format';

export interface RecruitmentChartPoint {
  date: string;
  count: number;
}

interface RecruitmentChartProps {
  data: RecruitmentChartPoint[];
}

/**
 * Biểu đồ cột thống kê số lượng hồ sơ ứng tuyển trong 30 ngày gần nhất dùng Recharts.
 * Nên được dynamic import với `ssr: false` ở dashboard để tránh lỗi đo kích thước ResponsiveContainer khi SSR.
 */
export function RecruitmentChart({ data }: RecruitmentChartProps) {
  const locale = useLocale();
  const t = useTranslations('admin');

  if (!data || data.length === 0) {
    return (
      <div className="flex h-72 min-h-[288px] items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-4 text-center text-sm text-muted-foreground">
        {t('noChartData')}
      </div>
    );
  }

  // Chuẩn hóa nhãn trục X ngắn gọn (dd/MM) và ngày đầy đủ (dd/MM/yyyy hoặc MM/dd/yyyy theo locale)
  const chartData = data.map((item) => {
    const fullDate = formatDate(item.date, locale);
    const shortDate = fullDate.slice(0, 5);
    return {
      date: item.date,
      shortDate,
      fullDate,
      count: item.count,
    };
  });

  return (
    // Container bắt buộc phải có chiều cao tường minh (h-72 / min-h-[288px]) để ResponsiveContainer render đúng
    <div className="h-72 min-h-[288px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            className="stroke-border/60"
          />
          <XAxis
            dataKey="shortDate"
            tickLine={false}
            axisLine={false}
            fontSize={12}
            className="fill-muted-foreground"
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            fontSize={12}
            className="fill-muted-foreground"
          />
          <Tooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.35 }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0]?.payload as {
                fullDate: string;
                count: number;
              };
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                  <span className="font-medium">
                    {t('chartTooltip', {
                      date: point.fullDate,
                      count: point.count,
                    })}
                  </span>
                </div>
              );
            }}
          />
          <Bar
            dataKey="count"
            fill="currentColor"
            className="text-primary"
            radius={[6, 6, 0, 0]}
            maxBarSize={40}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
