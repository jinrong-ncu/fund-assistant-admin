'use client';
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { FormSection } from '@/components/admin/FormSection';
import type { ReminderTask } from '@/types/reminderAdmin';
export const names = { aShareClose: 'A 股收盘', usClose: '美股收盘', dailyReturn: '每日收益' };
export function Task({
  initial,
  save,
  disabled,
}: {
  initial: ReminderTask;
  save: (task: ReminderTask) => void;
  disabled: boolean;
}) {
  const [task, set] = useState(initial);
  const daily = task.scene === 'dailyReturn',
    us = task.scene === 'usClose';
  const min = us ? '16:00' : '15:00';
  const eligible =
    task.start_time >= min &&
    task.cutoff > task.start_time &&
    task.headline.trim() &&
    task.retry_minutes >= 1 &&
    task.retry_minutes <= 120;
  return (
    <Card>
      <CardContent className="pt-6">
        <FormSection
          title={names[task.scene]}
          description={us ? '纽约时间 · 自动适配夏令时' : '北京时间'}
          actions={
            <Switch
              checked={task.enabled}
              aria-label={'启用' + names[task.scene]}
              onCheckedChange={(enabled) => set({ ...task, enabled })}
            />
          }
        >
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                开始时间
                <Input
                  type="time"
                  min={min}
                  value={task.start_time}
                  onChange={(e) => set({ ...task, start_time: e.target.value })}
                />
              </label>
              <label className="space-y-1">
                截止时间
                <Input
                  type="time"
                  value={task.cutoff}
                  onChange={(e) => set({ ...task, cutoff: e.target.value })}
                />
              </label>
            </div>
            <label className="block space-y-1">
              失败重试间隔（分钟）
              <Input
                type="number"
                min={1}
                max={120}
                value={task.retry_minutes || ''}
                onChange={(e) => set({ ...task, retry_minutes: Number(e.target.value) })}
              />
            </label>
            <label className="block space-y-1">
              通知名称
              <Input
                value={task.headline}
                maxLength={20}
                disabled={daily}
                onChange={(e) => set({ ...task, headline: e.target.value })}
              />
            </label>
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">
                {daily ? '收益更新提醒' : '活动结果通知'} · 查看模板 ID
              </summary>
              <p className="mt-2 break-all">{task.template_id}</p>
            </details>
            <div className="rounded-lg border bg-muted/40 p-4 space-y-1 text-xs">
              <p className="text-muted-foreground">消息预览 · 示例数据</p>
              <p className="text-sm font-semibold">{task.headline}</p>
              {daily ? (
                <>
                  <p>收益金额　128.56元</p>
                  <p>提醒时间　2026-12-31 {task.start_time}</p>
                </>
              ) : (
                <>
                  <p>活动时间　2026-12-31</p>
                  <p>{us ? '纳斯达克100+1.20%' : '上证+0.48%'}</p>
                  <p>{us ? '道指-0.20% 标普+0.68%' : '深证+0.56% 创业+0.92%'}</p>
                </>
              )}
            </div>
            {!eligible && (
              <p className="text-destructive">
                开始时间不得早于 {min}，截止时间须更晚，请检查名称与间隔。
              </p>
            )}
            <Button
              disabled={disabled || !eligible || JSON.stringify(initial) === JSON.stringify(task)}
              onClick={() => save(task)}
              className="w-full"
            >
              保存配置
            </Button>
          </div>
        </FormSection>
      </CardContent>
    </Card>
  );
}
