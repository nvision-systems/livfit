import { useEffect, useState } from 'react';
import {
  foodLogsRepo,
  isSupabaseConfigured,
  workoutLogsRepo,
} from '@livfit/lib';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Card, SegmentedControl } from './ui/primitives';

type MetricDomain = 'diet' | 'workouts';
type MetricPeriod = 'weekly' | 'monthly';
type SeriesKey = `${MetricDomain}_${MetricPeriod}`;

interface BarPoint {
  value: number;
  label: string;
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

export function HomeProgressCard({
  accentColor,
  userId,
}: {
  accentColor: string;
  userId?: string | null;
}) {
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

  const bars = cache[activeKey] ?? [];
  const title =
    domain === 'diet'
      ? `${period === 'weekly' ? 'Weekly' : 'Monthly'} calories (kcal)`
      : `${period === 'weekly' ? 'Weekly' : 'Monthly'} workout minutes`;

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{title}</Text>

      <SegmentedControl<MetricDomain>
        value={domain}
        onChange={setDomain}
        options={[
          { value: 'diet', label: 'Diet' },
          { value: 'workouts', label: 'Workouts' },
        ]}
      />

      <SegmentedControl<MetricPeriod>
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
        ]}
      />

      {bars.length === 0 ? (
        <Text style={styles.empty}>No {domain} trend data yet.</Text>
      ) : (
        <View style={styles.chartWrap}>
          <BarChart
            data={bars}
            barWidth={22}
            spacing={16}
            roundedTop
            frontColor={accentColor}
            noOfSections={4}
            height={150}
            rulesColor="#E2E8F0"
            xAxisColor="#E2E8F0"
            yAxisColor="transparent"
            yAxisTextStyle={{ color: '#64748B', fontSize: 10 }}
            xAxisLabelTextStyle={{ color: '#64748B', fontSize: 11 }}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  chartWrap: {
    paddingTop: 6,
    overflow: 'hidden',
  },
  empty: {
    fontSize: 12,
    color: '#64748B',
    paddingVertical: 20,
    textAlign: 'center',
  },
});
