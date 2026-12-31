'use client';
import { useQuery } from '@tanstack/react-query';
import { Bell, Users, Wallet, CheckCircle2, AlertTriangle, Activity } from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/features/auth/AuthContext';
import { MetricCard } from '@/components/admin/MetricCard';
import { Skeleton } from '@/components/ui/skeleton';
import type { ReminderOverview } from '@/types/reminderAdmin';
export const base = '/api/admin/reminders';
export function useOverview() {
  const { admin } = useAuth();
  return useQuery({
    queryKey: ['reminders', 'overview'],
    queryFn: () => apiClient.get<ReminderOverview>(base),
    enabled: !!admin?.permissions?.includes('config:write'),
    retry: false,
    refetchInterval: 60000,
  });
}
export function ReminderMetrics({ home = false }: { home?: boolean }) {
  const { data, isLoading } = useOverview();
  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (!data) return null;
  const m = data.metrics;
  const total = m.sent + m.failed;
  const cards = [
    ['订阅用户', m.subscribers, Users],
    ['收盘剩余次数', m.marketClose, Bell],
    ['收益剩余次数', m.dailyReturn, Wallet],
    ['今日成功', m.sent, CheckCircle2],
    ['今日失败', m.failed, AlertTriangle],
    ['今日成功率', total ? ((100 * m.sent) / total).toFixed(1) + '%' : '—', Activity],
  ] as const;
  return (
    <section className="space-y-3">
      {home && (
        <Link href="/operations/reminders" className="text-sm font-semibold hover:underline">
          订阅消息 →
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {cards.map(([title, value, Icon]) => (
          <MetricCard key={title} title={title} value={value} icon={<Icon className="size-4" />} />
        ))}
      </div>
      {m.uncertain > 0 && (
        <p className="text-sm text-destructive">
          今日有 {m.uncertain} 条回执不明，已暂停对应次数的使用，请核对微信侧记录。
        </p>
      )}
    </section>
  );
}
