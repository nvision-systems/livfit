'use client';

import { useEffect, useState } from 'react';
import {
  foodLogsRepo,
  isSupabaseConfigured,
  workoutLogsRepo,
} from '@livfit/lib';
import { Button, Card, CardContent } from '@livfit/ui';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type MetricDomain = 'diet' | 'workouts';
type MetricPeriod = 'weekly' | 'monthly';
type SeriesKey = `${MetricDomain}_${MetricPeriod}`;

interface BarPoint {
  label: string;
  value: number;
}

const PREVIEW_DATA: Record<SeriesKey, BarPoint[]> = {
  diet_weekly: [
    { label: 'Mon', value: 1450 },
    { label: 'Tue', value: 1580 },
    { label: 'Wed', value: 1390 },
    { label: 'Thu', value: 1620 },
    { label: 'Fri', value: 1510 },
    { label: 'Sat', value: 1480 },
    { label: 'Sun', value: 1320 },
  ],
  diet_monthly: [
    { label: 'Jul', value: 1490 },
    { label: 'Aug', value: 1530 },
    { label: 'Sep', value: 1470 },
    { label: 'Oct', value: 1560 },
    { label: 'Nov', value: 1510 },
    { label: 'Dec', value: 1480 },
  ],
  workouts_weekly: [
    { label: 'Mon', value: 20 },
    { label: 'Tue', value: 15 },
    { label: 'Wed', value: 25 },
    { label: 'Thu', value: 0 },
    { label: 'Fri', value: 30 },
    { label: 'Sat', value: 20 },
    { label: 'Sun', value: 10 },
  ],
  workouts_monthly: [
    { label: 'Jul', value: 240 },
    { label: 'Aug', value: 310 },
    { label: 'Sep', value: 280 },
    { label: 'Oct', value: 340 },
    { label: 'Nov', value: 320 },
    { label: 'Dec', value: 290 },
  ],
};

export function HomeProgressCard({ userId }: { userId?: string | null }) {
  const [domain, setDomain] = useState<MetricDomain>('diet');
  const [period, setPeriod] = useState<MetricPeriod>('weekly');
  const [cache, setCache] = useState<Partial<Record<SeriesKey, BarPoint[]>>>(
    isSupabaseConfigured ? {} : PREVIEW_DATA
  );

  const activeKey: SeriesKey = `${domain}_${period}`;

  useEffect(() => {
    if (!isSupabaseConfigured || !userId || cache[activeKey] !== undefined) return;
    let active = true;
    (async () => {
      try {
        let points: BarPoint[] = [];
        if (activeKey === 'diet_weekly') {
          const rows = await foodLogsRepo.getWeeklyTotals(userId, 7);
          points = rows.map((row) => ({
            label: String(row.week_start ?? '').slice(5, 10),
            value: Math.round(Number(row.avg_calories_kcal ?? 0)),
          }));
        } else if (activeKey === 'diet_monthly') {
          const rows = await foodLogsRepo.getMonthlyTotals(userId, 6);
          points = rows.map((row) => ({
            label: String(row.month_start ?? '').slice(0, 7),
            value: Math.round(Number(row.avg_calories_kcal ?? 0)),
          }));
        } else if (activeKey === 'workouts_weekly') {
          const rows = await workoutLogsRepo.getWeeklyTotals(userId, 7);
          points = rows.map((row) => ({
            label: String(row.week_start ?? '').slice(5, 10),
            value: Math.round(Number(row.total_duration_secs ?? 0) / 60),
          }));
        } else {
          const rows = await workoutLogsRepo.getMonthlyTotals(userId, 6);
          points = rows.map((row) => ({
            label: String(row.month_start ?? '').slice(0, 7),
            value: Math.round(Number(row.total_duration_secs ?? 0) / 60),
          }));
        }
        if (active) setCache((prev) => ({ ...prev, [activeKey]: points }));
      } catch (err) {
        console.error('Failed to load home progress trends:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeKey, userId, cache]);

  const data = cache[activeKey] ?? [];
  const title =
    domain === 'diet'
      ? `${period === 'weekly' ? 'Weekly' : 'Monthly'} calories (kcal)`
      : `${period === 'weekly' ? 'Weekly' : 'Monthly'} workout minutes`;

  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Progress &amp; Trends</h2>
            <p className="text-xs text-muted-foreground">{title}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1">
              <Button size="sm" variant={domain === 'diet' ? 'default' : 'outline'} onClick={() => setDomain('diet')}>
                Diet
              </Button>
              <Button size="sm" variant={domain === 'workouts' ? 'default' : 'outline'} onClick={() => setDomain('workouts')}>
                Workouts
              </Button>
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant={period === 'weekly' ? 'secondary' : 'outline'} onClick={() => setPeriod('weekly')}>
                Weekly
              </Button>
              <Button size="sm" variant={period === 'monthly' ? 'secondary' : 'outline'} onClick={() => setPeriod('monthly')}>
                Monthly
              </Button>
            </div>
          </div>
        </div>

        {data.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No {domain} trend data yet.
          </p>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
