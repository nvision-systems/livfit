import { formatDisplayDate } from '@livfit/lib';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { NEUTRALS, ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseIsoDate(value: string): Date {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date();
}

export interface MobileDateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  label?: string;
}

/**
 * Zero-dependency React Native date input that displays `dd-MMM-yyyy`
 * (e.g. `26-Dec-2026`) and opens an in-app calendar modal on iOS, Android, and Web.
 */
export function DateInput({
  value,
  onChange,
  placeholder = 'dd-MMM-yyyy',
  disabled = false,
  label = 'Select date',
}: MobileDateInputProps) {
  const role = (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient';
  const palette = ROLE_PALETTES[role];

  const [open, setOpen] = useState(false);
  const initial = useMemo(() => parseIsoDate(value), [value]);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  const openModal = () => {
    if (disabled) return;
    const base = parseIsoDate(value);
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const days = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = Array(firstWeekday).fill(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  return (
    <>
      <Pressable
        onPress={openModal}
        disabled={disabled}
        style={[styles.trigger, disabled && { opacity: 0.5 }]}
      >
        <Text style={[styles.triggerText, !value && styles.placeholder]}>
          {value ? formatDisplayDate(value) : placeholder}
        </Text>
        <Calendar size={16} color={palette.mutedForeground} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.title}>{label}</Text>
              <Pressable onPress={() => setOpen(false)}>
                <X size={20} color={NEUTRALS.foreground} />
              </Pressable>
            </View>

            <View style={styles.monthRow}>
              <Pressable onPress={() => shiftMonth(-1)} style={styles.navBtn}>
                <ChevronLeft size={16} color={NEUTRALS.foreground} />
              </Pressable>
              <Text style={styles.monthLabel}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <Pressable onPress={() => shiftMonth(1)} style={styles.navBtn}>
                <ChevronRight size={16} color={NEUTRALS.foreground} />
              </Pressable>
            </View>

            <View style={styles.grid}>
              {WEEKDAYS.map((wd) => (
                <Text key={wd} style={styles.weekday}>
                  {wd}
                </Text>
              ))}
              {days.map((day, idx) => {
                if (day === null) return <View key={`e-${idx}`} style={styles.dayCell} />;
                const iso = toIsoDate(viewYear, viewMonth, day);
                const selected = value === iso;
                return (
                  <Pressable
                    key={iso}
                    onPress={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    style={[styles.dayCell, selected && { backgroundColor: palette.primary }]}
                  >
                    <Text style={[styles.dayText, selected && { color: '#FFFFFF', fontWeight: '700' }]}>
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.footer}>
              <Pressable
                onPress={() => {
                  onChange('');
                  setOpen(false);
                }}
              >
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const t = new Date();
                  onChange(toIsoDate(t.getFullYear(), t.getMonth(), t.getDate()));
                  setOpen(false);
                }}
              >
                <Text style={[styles.todayText, { color: palette.primary }]}>Today</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
  },
  triggerText: { fontSize: 14, color: '#0F172A', fontWeight: '500' },
  placeholder: { color: '#94A39A', fontWeight: '400' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    paddingVertical: 6,
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  dayText: { fontSize: 13, color: '#0F172A' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  clearText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  todayText: { fontSize: 13, fontWeight: '700' },
});
