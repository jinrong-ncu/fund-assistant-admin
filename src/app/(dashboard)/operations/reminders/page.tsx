'use client';
import { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/features/auth/AuthContext';
import { PageHeader } from '@/components/admin/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { DataTable } from '@/components/admin/DataTable';
import { DataTableToolbar } from '@/components/admin/DataTableToolbar';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { base, ReminderMetrics, useOverview } from '@/features/reminders/Overview';
import { Task, names } from '@/features/reminders/Task';
import type {
  ReminderAction,
  ReminderPage,
  ReminderSubscriber,
  ReminderTask,
  ReminderLog,
  TaskScene,
} from '@/types/reminderAdmin';

const statuses: Record<string, string> = {
  sent: '已发送',
  failed: '失败',
  unknown: '结果未知',
  preparing: '准备中',
  sending: '发送中',
  skipped: '无可用次数或当日已发',
  blocked: '不在任务时段、已停用或提审中',
};
const reasons: Record<string, string> = {
  data: '无当日有效数据',
  token: '微信凭证不可用',
  wechat: '微信拒绝',
  revoked: '用户拒绝或授权失效',
  unconfirmed: '未收到明确回执',
  paused: '已暂停',
  interrupted: '任务中断',
  deferred: '等待下一批',
};
const time = (s: string | null) =>
  s ? new Date(s).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) : '—';
const identity = (u: ReminderSubscriber | ReminderLog) => (
  <div>
    {u.nickname || '微信用户'}
    <div className="text-xs text-muted-foreground">{u.user_code}</div>
  </div>
);
type Change = ReminderAction | ReminderTask;

export default function Reminders() {
  const { admin } = useAuth();
  const allowed = admin?.permissions?.includes('config:write');
  const detail =
    allowed &&
    admin?.permissions?.includes('users:read') &&
    admin.permissions.includes('portfolio:read');
  const overview = useOverview();
  const client = useQueryClient();
  const [tab, setTab] = useState('tasks');
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('');
  const [scene, setScene] = useState<TaskScene>('aShareClose');
  const [target, setTarget] = useState('');
  const [change, setChange] = useState<Change | null>(null);
  const [note, setNote] = useState('');
  const [page, paginate] = useState({ pageIndex: 0, pageSize: 20 });
  const reset = () => paginate({ ...page, pageIndex: 0 });
  const params = new URLSearchParams({
    page: String(page.pageIndex + 1),
    pageSize: String(page.pageSize),
    keyword,
    status,
    userCode: code,
  }).toString();
  const list = useQuery({
    queryKey: ['reminders', tab, params],
    enabled: !!detail && tab !== 'tasks',
    queryFn: () =>
      apiClient.get<ReminderPage<ReminderLog | ReminderSubscriber>>(
        base + '/' + tab + '?' + params,
      ),
    retry: false,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['reminders'] });
  const save = useMutation({
    mutationFn: async (input: Change) => {
      if ('action' in input) {
        const result = await apiClient.post<{ status: string; reason?: string | null; wx_code?: number | null }>(base + '/send', input);
        if (input.action === 'test') {
          if (result.status === 'blocked') return '提审中或订阅服务不可用';
          if (result.status === 'skipped') return '请检查可用次数及是否有发送中或结果未知的记录';
          if (result.status === 'sent') return '微信已接受发送请求，已扣 1 次';
          if (result.status === 'unknown') return '结果未知，已预留次数，请勿重复发送';
          if (result.reason) return (reasons[result.reason] || '发送失败') + (result.wx_code == null ? '' : '（微信错误码 ' + result.wx_code + '）');
        }
        return statuses[result.status] || '请查看发送记录';
      }
      await apiClient.put(base, input);
      return '配置已保存';
    },
    onSuccess: (msg) => {
      setNote(msg);
      void refresh();
    },
    onError: (e) => setNote(e.message),
  });
  const users: ColumnDef<ReminderSubscriber>[] = [
    { header: '用户', cell: ({ row }) => identity(row.original) },
    { header: '收盘剩余', accessorKey: 'marketClose' },
    { header: '收益剩余', accessorKey: 'dailyReturn' },
    { header: '最后授权', cell: ({ row }) => time(row.original.last_grant) },
    { header: '最后成功', cell: ({ row }) => time(row.original.last_sent) },
    {
      header: '操作',
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setTab('logs');
            setStatus('');
            setSearch('');
            setKeyword('');
            setCode(row.original.user_code);
            reset();
          }}
        >
          查看记录
        </Button>
      ),
    },
  ];
  const logs: ColumnDef<ReminderLog>[] = [
    { header: '用户', cell: ({ row }) => identity(row.original) },
    {
      header: '任务 / 日期',
      cell: ({ row: { original: r } }) => (
        <div>
          {names[r.scene]} · {{ cron: '定时', test: '测试', retry: '重试' }[r.source]}
          <div className="text-xs text-muted-foreground">{r.trading_date}</div>
        </div>
      ),
    },
    { header: '北京时间', cell: ({ row }) => time(row.original.updated_at) },
    {
      header: '结果',
      cell: ({ row: { original: r } }) => (
        <StatusBadge
          status={
            r.status === 'sent' ? 'healthy' : r.status === 'failed' ? 'unavailable' : 'degraded'
          }
          label={statuses[r.status]}
        />
      ),
    },
    {
      header: '扣次',
      cell: ({ row }) =>
        row.original.status === 'sent' ? '−1' : row.original.status === 'failed' ? '0' : '保留',
    },
    {
      header: '说明 / 微信码',
      cell: ({ row: { original: r } }) => [r.reason ? reasons[r.reason] : '', r.wx_code].join(' '),
    },
    {
      header: '操作',
      cell: ({ row: { original: r } }) =>
        r.status === 'failed' && r.source !== 'test' ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!overview.data?.allowed || save.isPending}
            onClick={() => setChange({ action: 'retry', id: r.id })}
          >
            重试
          </Button>
        ) : (
          '—'
        ),
    },
  ];
  if (!allowed) return <p>需要系统配置权限。</p>;
  if (overview.isLoading) return <Skeleton className="h-64" />;
  if (!overview.data)
    return (
      <Button variant="outline" onClick={() => void refresh()}>
        加载失败，点击重试
      </Button>
    );
  const toolbar = (
    <DataTableToolbar
      search={search}
      onSearchChange={(v) => {
        setSearch(v);
        if (!v) {
          setKeyword('');
          reset();
        }
      }}
      searchPlaceholder="昵称或用户编号，回车搜索"
      onSearchSubmit={(v) => {
        setKeyword(v);
        reset();
      }}
      onRefresh={() => void refresh()}
      filters={
        tab === 'logs' ? (
          <>
            {code && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setCode('');
                  reset();
                }}
              >
                {code} ×
              </Button>
            )}
            <select
              aria-label="发送结果"
              className="h-9 rounded-md border bg-background px-3 text-sm"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                reset();
              }}
            >
              <option value="">全部结果</option>
              {['sent', 'failed', 'unknown', 'preparing', 'sending'].map((s) => (
                <option key={s} value={s}>
                  {statuses[s]}
                </option>
              ))}
            </select>
          </>
        ) : null
      }
    />
  );
  const common = {
    pagination: page,
    onPaginationChange: paginate,
    toolbar,
    loading: list.isLoading,
    total: list.data?.total ?? 0,
  };
  return (
    <div className="space-y-5">
      <PageHeader
        title="订阅消息"
        description="两市共用收盘次数。统计按北京时间计算，仅微信确认成功后扣次。"
        actions={
          <Button variant="outline" onClick={() => void refresh()}>
            刷新
          </Button>
        }
      />
      {!overview.data.allowed && (
        <p className="rounded-lg border p-4 text-sm text-destructive">
          提审中或开关不可用，已暂停所有发送。
        </p>
      )}
      <ReminderMetrics />
      <p className="text-sm text-muted-foreground">
        {overview.data.metrics.last_tick
          ? '调度上次正常运行（北京时间） ' + time(overview.data.metrics.last_tick)
          : '尚未收到定时任务回报，请检查调度配置。'}
      </p>
      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v);
          setCode('');
          setStatus('');
          setKeyword('');
          setSearch('');
          reset();
          setNote('');
        }}
      >
        <TabsList>
          <TabsTrigger value="tasks">推送任务</TabsTrigger>
          {detail && (
            <>
              <TabsTrigger value="users">订阅用户</TabsTrigger>
              <TabsTrigger value="logs">发送记录</TabsTrigger>
            </>
          )}
        </TabsList>
      </Tabs>
      {note && (
        <p role="status" className="text-sm font-medium">
          {note}
        </p>
      )}
      {tab === 'tasks' ? (
        <>
          <div className="grid gap-4 xl:grid-cols-3">
            {overview.data.tasks.map((t) => (
              <Task
                key={t.updated_at + t.scene}
                initial={t}
                disabled={save.isPending}
                save={setChange}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            仅统计当天已更新的正式净值，含延迟公布的净值。没有有效数据时等到下次检查。收盘通知按当地交易日期校验行情。
          </p>
          {detail && (
            <section className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
              <span className="text-sm font-semibold">单人实发测试</span>
              <select
                className="h-9 rounded-md border bg-background px-3 text-sm"
                aria-label="测试任务"
                value={scene}
                onChange={(e) => setScene(e.target.value as TaskScene)}
              >
                {overview.data.tasks.map((t) => (
                  <option key={t.scene} value={t.scene}>
                    {names[t.scene]}
                  </option>
                ))}
              </select>
              <Input
                className="max-w-xs"
                placeholder="已获同意的测试用户编号"
                value={target}
                onChange={(e) => setTarget(e.target.value.trim().toUpperCase())}
              />
              <Button
                disabled={!target || !overview.data.allowed || save.isPending}
                onClick={() => setChange({ action: 'test', scene, userCode: target })}
              >
                立即测试
              </Button>
            </section>
          )}
        </>
      ) : list.isError ? (
        <p role="alert">{list.error.message}</p>
      ) : tab === 'users' ? (
        <DataTable
          {...common}
          columns={users}
          data={(list.data?.items ?? []) as ReminderSubscriber[]}
        />
      ) : (
        <DataTable {...common} columns={logs} data={(list.data?.items ?? []) as ReminderLog[]} />
      )}
      <ConfirmActionDialog
        open={!!change}
        onOpenChange={(open) => {
          if (!open) setChange(null);
        }}
        title={change && 'action' in change ? '确认发送真实微信通知？' : '保存推送配置？'}
        description={
          change && 'action' in change
            ? (change.action === 'test'
                ? names[change.scene] + ' · ' + change.userCode + '，立即使用当天真实数据发送。可重复测试，不占用定时名额。'
                : '仅在原交易日任务时段内重试，成功占用当日名额。') +
              '成功会扣 1 次授权。请确认已获得用户同意。'
            : change && 'enabled' in change
              ? names[change.scene] + (change.enabled ? '将按配置自动发送。' : '将暂停自动发送。')
              : ''
        }
        loading={save.isPending}
        onConfirm={() => {
          if (change) save.mutate(change);
          setChange(null);
        }}
      />
    </div>
  );
}
