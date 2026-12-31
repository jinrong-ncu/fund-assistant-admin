export type TaskScene = 'aShareClose' | 'usClose' | 'dailyReturn';
export interface ReminderTask {
  scene: TaskScene;
  enabled: boolean;
  start_time: string;
  cutoff: string;
  retry_minutes: number;
  headline: string;
  template_id: string;
  updated_at: string;
}
export interface ReminderMetrics {
  last_tick: string | null;
  subscribers: number;
  marketClose: number;
  dailyReturn: number;
  sent: number;
  failed: number;
  uncertain: number;
}
export interface ReminderSubscriber {
  user_code: string;
  nickname: string | null;
  last_grant: string;
  last_sent: string | null;
  marketClose: number;
  dailyReturn: number;
}
export interface ReminderLog {
  id: string;
  user_code: string;
  nickname: string | null;
  scene: TaskScene;
  trading_date: string;
  source: 'cron' | 'retry' | 'test';
  status: 'preparing' | 'sending' | 'sent' | 'failed' | 'unknown';
  reason: string | null;
  wx_code: number | null;
  created_at: string;
  updated_at: string;
}
export interface ReminderOverview {
  tasks: ReminderTask[];
  allowed: boolean;
  metrics: ReminderMetrics;
}
export interface ReminderPage<T> {
  items: T[];
  total: number;
}
export type ReminderAction =
  | { action: 'test'; scene: TaskScene; userCode: string }
  | { action: 'retry'; id: string };
