import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  dietPlansRepo,
  foodLibraryRepo,
  foodLogsRepo,
  formatDietPlanLabel,
  formatDisplayDate,
  getDietPlanProgress,
  isSupabaseConfigured,
  MEAL_TYPE_OPTIONS,
  mealPlanRepo,
  supabase,
  type DietPlanRecord,
  type FoodLibraryItem,
  type MealPlanItem,
  type MealType,
  type ServingUnit,
} from '@livfit/lib';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Minus,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Badge, Button, Card, ProgressBar, SegmentedControl } from '../../../components/ui/primitives';
import { NEUTRALS, ROLE_PALETTES } from '../../../constants/palette';
import { getDevBypassRole } from '../../../lib/devAuth';

type DietMode = 'log' | 'recall';
type RecallPeriod = 'daily' | 'weekly' | 'monthly';
type MenuFilter = 'all' | 'suggested' | 'protein' | 'low_salt' | 'fluids';

interface LocalFoodEntry {
  id: string;
  food_id: string | null;
  meal_type: MealType;
  name: string;
  unit: string;
  qty: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  salt_g: number;
  fluid_ml: number;
}

interface CartItem {
  key: string;
  food_id: string | null;
  name: string;
  unit: ServingUnit;
  qty: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  salt_g: number;
  fluid_ml: number;
}

const HIGH_SALT_PER_SERVING_G = 0.8;

const PREVIEW_LIBRARY: FoodLibraryItem[] = [
  { id: 'f1', name: 'Idli', serving_unit: 'piece', calories_kcal: 60, protein_g: 2, carbs_g: 12, fat_g: 0.3, salt_g: 0.2, fluid_ml: 30, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f2', name: 'Sambar', serving_unit: 'bowl', calories_kcal: 130, protein_g: 6, carbs_g: 18, fat_g: 4, salt_g: 0.9, fluid_ml: 150, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f3', name: 'Curd rice', serving_unit: 'bowl', calories_kcal: 320, protein_g: 9, carbs_g: 48, fat_g: 10, salt_g: 0.8, fluid_ml: 150, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f4', name: 'Sprouts', serving_unit: 'bowl', calories_kcal: 120, protein_g: 9, carbs_g: 20, fat_g: 2, salt_g: 0.2, fluid_ml: 60, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f5', name: 'Buttermilk', serving_unit: 'glass', calories_kcal: 90, protein_g: 2, carbs_g: 14, fat_g: 3, salt_g: 0.4, fluid_ml: 200, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f6', name: 'Paneer bhurji', serving_unit: 'bowl', calories_kcal: 240, protein_g: 16, carbs_g: 6, fat_g: 17, salt_g: 0.5, fluid_ml: 40, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f7', name: 'Water', serving_unit: 'glass', calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, salt_g: 0, fluid_ml: 200, is_active: true, created_by: null, created_at: '', updated_at: '' },
];

const INITIAL_ENTRIES: LocalFoodEntry[] = [
  { id: 'e1', food_id: 'f1', meal_type: 'breakfast', name: 'Idli', unit: 'piece', qty: 3, calories_kcal: 60, protein_g: 2, carbs_g: 12, fat_g: 0.3, salt_g: 0.2, fluid_ml: 30 },
  { id: 'e2', food_id: 'f2', meal_type: 'breakfast', name: 'Sambar', unit: 'bowl', qty: 1, calories_kcal: 130, protein_g: 6, carbs_g: 18, fat_g: 4, salt_g: 0.9, fluid_ml: 150 },
  { id: 'e3', food_id: 'f5', meal_type: 'morning_snack', name: 'Buttermilk', unit: 'glass', qty: 1, calories_kcal: 90, protein_g: 2, carbs_g: 14, fat_g: 3, salt_g: 0.4, fluid_ml: 200 },
  { id: 'e4', food_id: 'f3', meal_type: 'lunch', name: 'Curd rice', unit: 'bowl', qty: 1, calories_kcal: 320, protein_g: 9, carbs_g: 48, fat_g: 10, salt_g: 0.8, fluid_ml: 150 },
];

const YESTERDAY_PREVIEW_ENTRIES: LocalFoodEntry[] = [
  { id: 'y1', food_id: null, meal_type: 'breakfast', name: 'Dosa', unit: 'piece', qty: 2, calories_kcal: 135, protein_g: 3, carbs_g: 22, fat_g: 4, salt_g: 0.4, fluid_ml: 20 },
  { id: 'y2', food_id: null, meal_type: 'lunch', name: 'Dal rice', unit: 'bowl', qty: 1, calories_kcal: 360, protein_g: 12, carbs_g: 56, fat_g: 8, salt_g: 0.7, fluid_ml: 180 },
  { id: 'y3', food_id: null, meal_type: 'dinner', name: 'Chapati', unit: 'piece', qty: 2, calories_kcal: 120, protein_g: 4, carbs_g: 20, fat_g: 3, salt_g: 0.2, fluid_ml: 10 },
];

const PREVIEW_PLAN: MealPlanItem[] = [
  { id: 'p1', patient_id: 'preview', meal_type: 'breakfast', food_id: 'f1', food_name_snapshot: 'Idli', serving_unit_snapshot: 'piece', quantity: 3, notes: null, assigned_by: null, created_at: '' },
  { id: 'p2', patient_id: 'preview', meal_type: 'breakfast', food_id: 'f2', food_name_snapshot: 'Sambar', serving_unit_snapshot: 'bowl', quantity: 1, notes: null, assigned_by: null, created_at: '' },
  { id: 'p3', patient_id: 'preview', meal_type: 'dinner', food_id: 'f4', food_name_snapshot: 'Sprouts', serving_unit_snapshot: 'bowl', quantity: 1, notes: null, assigned_by: null, created_at: '' },
];

function formatDateLabel(date: Date): string {
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  const formatted = formatDisplayDate(date);
  return isToday ? `Today, ${formatted}` : formatted;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isSameOrAfterToday(date: Date): boolean {
  return toLocalDateKey(date) >= toLocalDateKey(new Date());
}

function isFutureDate(date: Date): boolean {
  return toLocalDateKey(date) > toLocalDateKey(new Date());
}

function isPlanItemEaten(item: MealPlanItem, mealEntries: LocalFoodEntry[]): boolean {
  return mealEntries.some(
    (e) =>
      (e.food_id && e.food_id === item.food_id) ||
      e.name.trim().toLowerCase() === item.food_name_snapshot.trim().toLowerCase()
  );
}

export default function DietTabScreen() {
  const router = useRouter();
  const role = (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient';
  const palette = ROLE_PALETTES[role];

  const [mode, setMode] = useState<DietMode>('log');
  const [period, setPeriod] = useState<RecallPeriod>('daily');
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [entries, setEntries] = useState<LocalFoodEntry[]>(isSupabaseConfigured ? [] : INITIAL_ENTRIES);
  const [targets, setTargets] = useState(DEFAULT_DAILY_TARGET);
  const [library, setLibrary] = useState<FoodLibraryItem[]>(isSupabaseConfigured ? [] : PREVIEW_LIBRARY);
  const [mealPlan, setMealPlan] = useState<MealPlanItem[]>(isSupabaseConfigured ? [] : PREVIEW_PLAN);
  const [activePlan, setActivePlan] = useState<DietPlanRecord | null>(
    isSupabaseConfigured
      ? null
      : {
          id: 'dp-preview',
          patient_id: 'preview',
          name: 'Week 3–6 High Protein',
          start_date: '2026-12-15',
          end_date: '2027-01-08',
          status: 'active',
          created_by: null,
          created_at: '',
        }
  );
  const [notice, setNotice] = useState<string | null>(null);

  // Edit entry modal
  const [editingEntry, setEditingEntry] = useState<LocalFoodEntry | null>(null);
  const [editQty, setEditQty] = useState('1');
  const [editMealType, setEditMealType] = useState<MealType>('breakfast');
  const [editFoodId, setEditFoodId] = useState<string>('');

  // Meal Cart modal
  const [cartOpen, setCartOpen] = useState(false);
  const [cartMealType, setCartMealType] = useState<MealType>('breakfast');
  const [cartSearch, setCartSearch] = useState('');
  const [cartFilter, setCartFilter] = useState<MenuFilter>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [savingCart, setSavingCart] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customSalt, setCustomSalt] = useState('');

  const [weeklyBars, setWeeklyBars] = useState<{ value: number; label: string }[]>(
    isSupabaseConfigured
      ? []
      : [
          { value: 1950, label: 'M' },
          { value: 2100, label: 'T' },
          { value: 1820, label: 'W' },
          { value: 2040, label: 'T' },
          { value: 1635, label: 'F' },
          { value: 1980, label: 'S' },
          { value: 2150, label: 'S' },
        ]
  );
  const [monthlyBars, setMonthlyBars] = useState<{ value: number; label: string }[]>(
    isSupabaseConfigured
      ? []
      : [
          { value: 1910, label: 'W1' },
          { value: 2050, label: 'W2' },
          { value: 1980, label: 'W3' },
          { value: 1950, label: 'W4' },
        ]
  );

  const dateKey = toLocalDateKey(selectedDate);
  const todayKey = toLocalDateKey(new Date());
  const isTodayOrFuture = isSameOrAfterToday(selectedDate);
  const isFuture = isFutureDate(selectedDate);

  const [previewByDate, setPreviewByDate] = useState<Record<string, LocalFoodEntry[]>>(() => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return {
      [todayKey]: INITIAL_ENTRIES,
      [toLocalDateKey(yesterday)]: YESTERDAY_PREVIEW_ENTRIES,
    };
  });

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const loadForDate = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setEntries(previewByDate[dateKey] ?? []);
      return;
    }
    try {
      const { data: me } = await supabase.auth.getUser();
      if (!me.user) return;
      const [logs, targetRow, foods, weekly, monthly, assignedPlan, currentPlan] = await Promise.all([
        foodLogsRepo.listByDate(me.user.id, dateKey),
        dailyTargetsRepo.getForUser(me.user.id),
        foodLibraryRepo.list(),
        foodLogsRepo.getWeeklyTotals(me.user.id, 7),
        foodLogsRepo.getMonthlyTotals(me.user.id, 6),
        mealPlanRepo.listForPatient(me.user.id),
        dietPlansRepo.getActiveForPatient(me.user.id),
      ]);
      setLibrary(foods);
      setMealPlan(assignedPlan);
      setActivePlan(currentPlan);
      if (targetRow) {
        setTargets({
          calories_kcal: Number(targetRow.calories_kcal),
          protein_g: Number(targetRow.protein_g),
          carbs_g: Number(targetRow.carbs_g),
          fat_g: Number(targetRow.fat_g),
          salt_g: Number(targetRow.salt_g),
          fluid_ml: Number(targetRow.fluid_ml),
        });
      }
      setEntries(
        logs.map((l) => {
          const qty = Number(l.quantity) || 1;
          return {
            id: l.id,
            food_id: l.food_id,
            meal_type: l.meal_type,
            name: l.food_name_snapshot,
            unit: l.serving_unit_snapshot,
            qty,
            calories_kcal: Number(l.calories_kcal) / qty,
            protein_g: Number(l.protein_g) / qty,
            carbs_g: Number(l.carbs_g) / qty,
            fat_g: Number(l.fat_g) / qty,
            salt_g: Number(l.salt_g) / qty,
            fluid_ml: Number(l.fluid_ml) / qty,
          };
        })
      );
      setWeeklyBars(
        weekly.slice().reverse().map((w) => ({ value: Math.round(Number(w.avg_calories_kcal)), label: w.week_start.slice(5) }))
      );
      setMonthlyBars(
        monthly.slice().reverse().map((m) => ({ value: Math.round(Number(m.avg_calories_kcal)), label: m.month_start.slice(2, 7) }))
      );
    } catch (err) {
      console.error('Failed to load mobile nutrition:', err);
    }
  }, [dateKey, previewByDate]);

  useEffect(() => {
    void loadForDate();
  }, [loadForDate]);

  const shiftDate = (delta: number) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(prev.getDate() + delta);
      if (isFutureDate(next)) return prev;
      return next;
    });
  };

  const adjustQty = async (id: string, delta: number) => {
    if (isFuture) return;
    const current = entries.find((e) => e.id === id);
    if (!current) return;
    const nextQty = Math.max(0, Math.round(current.qty + delta));
    if (isSupabaseConfigured) {
      try {
        if (nextQty === 0) await foodLogsRepo.remove(id);
        else await foodLogsRepo.updateQuantity(id, nextQty);
      } catch (err) {
        console.error('Failed to update food log:', err);
        return;
      }
    }
    setEntries((prev) => {
      const next = prev.map((e) => (e.id === id ? { ...e, qty: nextQty } : e)).filter((e) => e.qty > 0);
      if (!isSupabaseConfigured) setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
      return next;
    });
  };

  const openCart = (mealType: MealType) => {
    if (isFuture) return;
    setCartMealType(mealType);
    setCart([]);
    setCartSearch('');
    setCartFilter('all');
    setShowCustomForm(false);
    setCartOpen(true);
  };

  const updateCartFoodQty = (food: FoodLibraryItem, delta: number) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.food_id === food.id);
      if (!existing) {
        if (delta <= 0) return prev;
        return [
          ...prev,
          {
            key: food.id,
            food_id: food.id,
            name: food.name,
            unit: food.serving_unit,
            qty: delta,
            calories_kcal: Number(food.calories_kcal),
            protein_g: Number(food.protein_g),
            carbs_g: Number(food.carbs_g),
            fat_g: Number(food.fat_g),
            salt_g: Number(food.salt_g),
            fluid_ml: Number(food.fluid_ml),
          },
        ];
      }
      const nextQty = Math.round(existing.qty + delta);
      if (nextQty <= 0) return prev.filter((c) => c.key !== existing.key);
      return prev.map((c) => (c.key === existing.key ? { ...c, qty: nextQty } : c));
    });
  };

  const addCustomToCart = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    setCart((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        food_id: null,
        name: trimmed,
        unit: 'serving',
        qty: 1,
        calories_kcal: parseFloat(customKcal) || 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        salt_g: parseFloat(customSalt) || 0,
        fluid_ml: 0,
      },
    ]);
    setCustomName('');
    setCustomKcal('');
    setCustomSalt('');
    setShowCustomForm(false);
  };

  const saveCart = async () => {
    if (cart.length === 0 || isFuture) return;
    setSavingCart(true);
    try {
      if (isSupabaseConfigured) {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user) return;
        await Promise.all(
          cart.map((item) =>
            foodLogsRepo.addEntry({
              user_id: me.user!.id,
              plan_id: activePlan?.id ?? null,
              food_id: item.food_id,
              food_name_snapshot: item.name,
              serving_unit_snapshot: item.unit,
              log_date: dateKey,
              meal_type: cartMealType,
              quantity: item.qty,
              ...(item.food_id === null
                ? {
                    calories_kcal: item.calories_kcal * item.qty,
                    protein_g: 0,
                    carbs_g: 0,
                    fat_g: 0,
                    salt_g: item.salt_g * item.qty,
                    fluid_ml: 0,
                  }
                : {}),
            })
          )
        );
        await loadForDate();
      } else {
        const added: LocalFoodEntry[] = cart.map((item, idx) => ({
          id: `c-${Date.now()}-${idx}`,
          food_id: item.food_id,
          meal_type: cartMealType,
          name: item.name,
          unit: item.unit,
          qty: item.qty,
          calories_kcal: item.calories_kcal,
          protein_g: item.protein_g,
          carbs_g: item.carbs_g,
          fat_g: item.fat_g,
          salt_g: item.salt_g,
          fluid_ml: item.fluid_ml,
        }));
        setEntries((prev) => {
          const next = [...prev, ...added];
          setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
          return next;
        });
      }
      flashNotice(`Saved ${cart.length} item(s).`);
      setCartOpen(false);
      setCart([]);
    } catch (err) {
      console.error('Failed to save meal cart:', err);
    } finally {
      setSavingCart(false);
    }
  };

  const handleQuickWater = async () => {
    if (isFuture) return;
    const waterFood = library.find((f) => f.name.toLowerCase().includes('water'));
    if (isSupabaseConfigured && waterFood) {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user) return;
        await foodLogsRepo.addEntry({
          user_id: me.user.id,
          food_id: waterFood.id,
          food_name_snapshot: waterFood.name,
          serving_unit_snapshot: waterFood.serving_unit,
          log_date: dateKey,
          meal_type: 'morning_snack',
          quantity: 1,
        });
        await loadForDate();
        flashNotice(`Logged ${waterFood.name} (+${waterFood.fluid_ml || 200} ml)`);
        return;
      } catch (err) {
        console.error('Failed to log water:', err);
      }
    }
    setEntries((prev) => {
      const next: LocalFoodEntry[] = [
        ...prev,
        {
          id: `water-${Date.now()}`,
          food_id: waterFood?.id ?? null,
          meal_type: 'morning_snack',
          name: 'Water',
          unit: 'glass',
          qty: 1,
          calories_kcal: 0,
          protein_g: 0,
          carbs_g: 0,
          fat_g: 0,
          salt_g: 0,
          fluid_ml: 200,
        },
      ];
      if (!isSupabaseConfigured) setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
      return next;
    });
    flashNotice('Logged +200 ml water');
  };

  const handleLogRemainingPlan = async (mealType: MealType) => {
    if (isFuture) return;
    const mealEntries = entries.filter((e) => e.meal_type === mealType);
    const pending = mealPlan.filter(
      (item) => item.meal_type === mealType && !isPlanItemEaten(item, mealEntries)
    );
    if (pending.length === 0) return;
    if (isSupabaseConfigured) {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user) return;
        await Promise.all(
          pending.map((item) =>
            foodLogsRepo.addEntry({
              user_id: me.user!.id,
              plan_id: activePlan?.id ?? null,
              food_id: item.food_id,
              food_name_snapshot: item.food_name_snapshot,
              serving_unit_snapshot: item.serving_unit_snapshot,
              log_date: dateKey,
              meal_type: mealType,
              quantity: Number(item.quantity) || 1,
            })
          )
        );
        await loadForDate();
        flashNotice(`Logged ${pending.length} remaining item(s).`);
      } catch (err) {
        console.error('Failed to log remaining plan:', err);
      }
      return;
    }
    const added: LocalFoodEntry[] = pending.map((item, idx) => {
      const lib = library.find((f) => f.id === item.food_id);
      return {
        id: `plan-${Date.now()}-${idx}`,
        food_id: item.food_id,
        meal_type: mealType,
        name: item.food_name_snapshot,
        unit: item.serving_unit_snapshot,
        qty: Number(item.quantity) || 1,
        calories_kcal: Number(lib?.calories_kcal ?? 0),
        protein_g: Number(lib?.protein_g ?? 0),
        carbs_g: Number(lib?.carbs_g ?? 0),
        fat_g: Number(lib?.fat_g ?? 0),
        salt_g: Number(lib?.salt_g ?? 0),
        fluid_ml: Number(lib?.fluid_ml ?? 0),
      };
    });
    setEntries((prev) => {
      const next = [...prev, ...added];
      setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
      return next;
    });
    flashNotice(`Logged ${pending.length} remaining item(s).`);
  };

  const openEditEntry = (entry: LocalFoodEntry) => {
    if (isFuture) return;
    setEditingEntry(entry);
    setEditQty(String(entry.qty));
    setEditMealType(entry.meal_type);
    setEditFoodId(entry.food_id ?? '');
  };

  const saveEditEntry = async () => {
    if (!editingEntry || isFuture) return;
    const nextQty = parseFloat(editQty);
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      await deleteEntry(editingEntry.id);
      return;
    }
    const swappedFood =
      editFoodId && editFoodId !== editingEntry.food_id
        ? library.find((f) => f.id === editFoodId)
        : undefined;

    if (swappedFood) {
      if (isSupabaseConfigured) {
        try {
          const { data: me } = await supabase.auth.getUser();
          if (!me.user) return;
          await foodLogsRepo.remove(editingEntry.id);
          await foodLogsRepo.addEntry({
            user_id: me.user.id,
            plan_id: activePlan?.id ?? null,
            food_id: swappedFood.id,
            food_name_snapshot: swappedFood.name,
            serving_unit_snapshot: swappedFood.serving_unit,
            log_date: dateKey,
            meal_type: editMealType,
            quantity: nextQty,
          });
          await loadForDate();
        } catch (err) {
          console.error('Failed to swap entry:', err);
          return;
        }
      } else {
        setEntries((prev) => {
          const next = prev.map((e) =>
            e.id === editingEntry.id
              ? {
                  ...e,
                  food_id: swappedFood.id,
                  name: swappedFood.name,
                  unit: swappedFood.serving_unit,
                  qty: nextQty,
                  meal_type: editMealType,
                  calories_kcal: Number(swappedFood.calories_kcal),
                  protein_g: Number(swappedFood.protein_g),
                  carbs_g: Number(swappedFood.carbs_g),
                  fat_g: Number(swappedFood.fat_g),
                  salt_g: Number(swappedFood.salt_g),
                  fluid_ml: Number(swappedFood.fluid_ml),
                }
              : e
          );
          setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
          return next;
        });
      }
    } else {
      if (isSupabaseConfigured) {
        try {
          await foodLogsRepo.updateEntry(editingEntry.id, { quantity: nextQty, meal_type: editMealType });
        } catch (err) {
          console.error('Failed to update entry:', err);
          return;
        }
      }
      setEntries((prev) => {
        const next = prev.map((e) =>
          e.id === editingEntry.id ? { ...e, qty: nextQty, meal_type: editMealType } : e
        );
        if (!isSupabaseConfigured) setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
        return next;
      });
    }
    setEditingEntry(null);
    flashNotice('Entry updated.');
  };

  const deleteEntry = async (id: string) => {
    if (isFuture) return;
    if (isSupabaseConfigured) {
      try {
        await foodLogsRepo.remove(id);
      } catch (err) {
        console.error('Failed to delete entry:', err);
        return;
      }
    }
    setEntries((prev) => {
      const next = prev.filter((e) => e.id !== id);
      if (!isSupabaseConfigured) setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
      return next;
    });
    setEditingEntry(null);
    flashNotice('Entry removed.');
  };

  const totals = useMemo(
    () =>
      entries.reduce(
        (acc, e) => ({
          calories_kcal: acc.calories_kcal + e.calories_kcal * e.qty,
          protein_g: acc.protein_g + e.protein_g * e.qty,
          carbs_g: acc.carbs_g + e.carbs_g * e.qty,
          fat_g: acc.fat_g + e.fat_g * e.qty,
          salt_g: acc.salt_g + e.salt_g * e.qty,
          fluid_ml: acc.fluid_ml + e.fluid_ml * e.qty,
        }),
        { calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, salt_g: 0, fluid_ml: 0 }
      ),
    [entries]
  );

  const cartTotals = useMemo(
    () =>
      cart.reduce(
        (acc, c) => ({
          items: acc.items + 1,
          kcal: acc.kcal + c.calories_kcal * c.qty,
          salt: acc.salt + c.salt_g * c.qty,
          fluid: acc.fluid + c.fluid_ml * c.qty,
        }),
        { items: 0, kcal: 0, salt: 0, fluid: 0 }
      ),
    [cart]
  );

  const suggestedIdsForCartMeal = useMemo(
    () => new Set(mealPlan.filter((m) => m.meal_type === cartMealType).map((m) => m.food_id)),
    [mealPlan, cartMealType]
  );

  const filteredMenu = useMemo(() => {
    const q = cartSearch.trim().toLowerCase();
    return library.filter((f) => {
      if (q && !f.name.toLowerCase().includes(q)) return false;
      if (cartFilter === 'suggested') return suggestedIdsForCartMeal.has(f.id);
      if (cartFilter === 'protein') return Number(f.protein_g) >= 6;
      if (cartFilter === 'low_salt') return Number(f.salt_g) < 0.5;
      if (cartFilter === 'fluids') return Number(f.fluid_ml) >= 120;
      return true;
    });
  }, [library, cartSearch, cartFilter, suggestedIdsForCartMeal]);

  const assignedDayTotals = useMemo(() => {
    if (mealPlan.length === 0) {
      return {
        kcal: targets.calories_kcal,
        salt: targets.salt_g,
        fluid: targets.fluid_ml,
        source: 'Daily target' as const,
      };
    }
    return mealPlan.reduce(
      (acc, item) => {
        const lib = library.find((f) => f.id === item.food_id);
        const qty = Number(item.quantity) || 1;
        return {
          kcal: acc.kcal + Number(lib?.calories_kcal ?? 0) * qty,
          salt: acc.salt + Number(lib?.salt_g ?? 0) * qty,
          fluid: acc.fluid + Number(lib?.fluid_ml ?? 0) * qty,
          source: 'Meal plan' as const,
        };
      },
      { kcal: 0, salt: 0, fluid: 0, source: 'Meal plan' as const }
    );
  }, [mealPlan, library, targets]);

  const saltRatio = assignedDayTotals.salt > 0 ? totals.salt_g / assignedDayTotals.salt : 0;
  const fluidRatio = assignedDayTotals.fluid > 0 ? totals.fluid_ml / assignedDayTotals.fluid : 0;
  const saltLeft = Math.max(0, assignedDayTotals.salt - totals.salt_g);
  const fluidLeft = Math.max(0, assignedDayTotals.fluid - totals.fluid_ml);
  const projectedSalt = totals.salt_g + cartTotals.salt;
  const projectedFluid = totals.fluid_ml + cartTotals.fluid;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <SegmentedControl<DietMode>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'log', label: 'Food Entry' },
          { value: 'recall', label: 'Metrics' },
        ]}
      />

      {notice && (
        <View style={[styles.notice, { backgroundColor: palette.secondary, borderColor: palette.border }]}>
          <Text style={[styles.noticeText, { color: palette.primary }]}>{notice}</Text>
        </View>
      )}

      {mode === 'log' && (
        <>
          {activePlan && (() => {
            const prog = getDietPlanProgress(activePlan);
            return (
              <View
                style={{
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: palette.border,
                  backgroundColor: palette.secondary,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  gap: 6,
                }}
              >
                <View style={styles.between}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                    {activePlan.name}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: palette.primary }}>
                    {prog.totalDays !== null ? `Day ${prog.currentDay} of ${prog.totalDays}` : `Day ${prog.currentDay}`}
                  </Text>
                </View>
                {prog.percent !== null && (
                  <ProgressBar value={prog.currentDay} max={prog.totalDays ?? 1} color={palette.primary} />
                )}
                <View style={styles.between}>
                  <Text style={{ fontSize: 11, color: '#64748B' }}>
                    {prog.endDateLabel ? `Ends ${prog.endDateLabel}` : 'Ongoing plan'}
                  </Text>
                  {prog.percent !== null && (
                    <Text style={{ fontSize: 11, fontWeight: '700', color: palette.primary }}>
                      {prog.percent}%
                    </Text>
                  )}
                </View>
              </View>
            );
          })()}
          <View style={styles.dateBar}>
            <Pressable onPress={() => shiftDate(-1)} style={styles.dateBtn}>
              <ChevronLeft size={16} color={NEUTRALS.foreground} />
            </Pressable>
            <Text style={styles.dateLabel}>{formatDateLabel(selectedDate)}</Text>
            <Pressable
              onPress={() => shiftDate(1)}
              disabled={isTodayOrFuture}
              style={[styles.dateBtn, isTodayOrFuture && { opacity: 0.35 }]}
            >
              <ChevronRight size={16} color={NEUTRALS.foreground} />
            </Pressable>
          </View>

          <Card style={styles.cardGap}>
            <View style={styles.between}>
              <Text style={styles.cardTitle}>
                Assigned vs Eaten <Text style={styles.metaText}>({assignedDayTotals.source})</Text>
              </Text>
            </View>

            <View style={{ gap: 8 }}>
              <View style={styles.compareRow}>
                <Text style={styles.compareLabel}>Calories</Text>
                <Text style={styles.compareVal}>
                  {Math.round(totals.calories_kcal)} / {Math.round(assignedDayTotals.kcal)} kcal
                </Text>
              </View>
              <ProgressBar value={totals.calories_kcal} max={assignedDayTotals.kcal} />

              <View style={styles.compareRow}>
                <Text style={styles.compareLabel}>Salt</Text>
                <Text
                  style={[
                    styles.compareVal,
                    saltRatio >= 1 && { color: NEUTRALS.danger },
                    saltRatio >= 0.8 && saltRatio < 1 && { color: NEUTRALS.warning },
                  ]}
                >
                  {totals.salt_g.toFixed(1)} / {assignedDayTotals.salt.toFixed(1)} g
                  {saltRatio >= 1 ? ' · Over' : ` (${saltLeft.toFixed(1)}g left)`}
                </Text>
              </View>
              <ProgressBar
                value={totals.salt_g}
                max={assignedDayTotals.salt}
                color={saltRatio >= 1 ? NEUTRALS.danger : NEUTRALS.warning}
              />

              <View style={styles.compareRow}>
                <Text style={styles.compareLabel}>Fluid</Text>
                <Text
                  style={[
                    styles.compareVal,
                    fluidRatio >= 1 && { color: NEUTRALS.danger },
                    fluidRatio >= 0.8 && fluidRatio < 1 && { color: NEUTRALS.warning },
                  ]}
                >
                  {Math.round(totals.fluid_ml)} / {Math.round(assignedDayTotals.fluid)} ml
                  {fluidRatio >= 1 ? ' · Over' : ` (${Math.round(fluidLeft)}ml left)`}
                </Text>
              </View>
              <ProgressBar
                value={totals.fluid_ml}
                max={assignedDayTotals.fluid}
                color={fluidRatio >= 1 ? NEUTRALS.danger : NEUTRALS.fluid}
              />
            </View>

            <View style={styles.chipWrap}>
              <Badge variant="secondary" label={`Protein ${totals.protein_g.toFixed(1)}/${targets.protein_g}g`} />
              <Badge variant="secondary" label={`Carbs ${totals.carbs_g.toFixed(0)}/${targets.carbs_g}g`} />
              <Badge variant="secondary" label={`Fat ${totals.fat_g.toFixed(1)}/${targets.fat_g}g`} />
            </View>

            {(saltRatio >= 0.8 || fluidRatio >= 0.8) && (
              <View
                style={[
                  styles.alertBox,
                  { backgroundColor: saltRatio >= 1 || fluidRatio >= 1 ? NEUTRALS.dangerBg : NEUTRALS.warningBg },
                ]}
              >
                <AlertTriangle
                  size={14}
                  color={saltRatio >= 1 || fluidRatio >= 1 ? NEUTRALS.danger : NEUTRALS.warning}
                />
                <Text
                  style={[
                    styles.alertText,
                    { color: saltRatio >= 1 || fluidRatio >= 1 ? NEUTRALS.danger : NEUTRALS.warning },
                  ]}
                >
                  {saltRatio >= 1
                    ? 'Exceeded daily salt limit.'
                    : saltRatio >= 0.8
                    ? `Approaching salt limit (${saltLeft.toFixed(1)}g left).`
                    : fluidRatio >= 1
                    ? 'Exceeded daily fluid target.'
                    : `Approaching fluid limit (${Math.round(fluidLeft)}ml left).`}
                </Text>
              </View>
            )}

            {!isFuture && (
              <Button variant="outline" size="sm" onPress={handleQuickWater} style={styles.waterBtn}>
                <Droplets size={14} color={NEUTRALS.fluid} />
                <Text style={[styles.waterBtnText, { color: NEUTRALS.fluid }]}>+200 ml water</Text>
              </Button>
            )}
          </Card>
        </>
      )}

      {mode === 'log' ? (
        <View style={styles.listGap}>
          {MEAL_TYPE_OPTIONS.map((slot) => {
            const mealEntries = entries.filter((e) => e.meal_type === slot.value);
            const assignedItems = mealPlan.filter((m) => m.meal_type === slot.value);
            const eatenCount = assignedItems.filter((m) => isPlanItemEaten(m, mealEntries)).length;
            const pendingCount = assignedItems.length - eatenCount;
            const mealKcal = mealEntries.reduce((sum, e) => sum + e.calories_kcal * e.qty, 0);
            const mealSalt = mealEntries.reduce((sum, e) => sum + e.salt_g * e.qty, 0);
            const mealFluid = mealEntries.reduce((sum, e) => sum + e.fluid_ml * e.qty, 0);
            const slotAssigned = assignedItems.reduce(
              (acc, item) => {
                const lib = library.find((f) => f.id === item.food_id);
                const qty = Number(item.quantity) || 1;
                return {
                  kcal: acc.kcal + Number(lib?.calories_kcal ?? 0) * qty,
                  salt: acc.salt + Number(lib?.salt_g ?? 0) * qty,
                  fluid: acc.fluid + Number(lib?.fluid_ml ?? 0) * qty,
                };
              },
              { kcal: 0, salt: 0, fluid: 0 }
            );

            return (
              <Card key={slot.value} style={styles.cardGap}>
                <View style={styles.between}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={styles.mealTitle}>{slot.label}</Text>
                      {assignedItems.length > 0 && (
                        <Badge
                          variant={pendingCount === 0 ? 'success' : 'warning'}
                          label={`${eatenCount}/${assignedItems.length} eaten`}
                        />
                      )}
                    </View>
                    <Text style={styles.metaText}>{Math.round(mealKcal)} kcal</Text>
                  </View>
                  {!isFuture && (
                    <Pressable
                      onPress={() => openCart(slot.value)}
                      style={[styles.addBtn, { backgroundColor: palette.primary }]}
                    >
                      <Plus size={12} color="#FFFFFF" />
                      <Text style={styles.addBtnText}>Add</Text>
                    </Pressable>
                  )}
                </View>

                {assignedItems.length > 0 && (
                  <View style={[styles.planBox, { backgroundColor: palette.secondary, borderColor: palette.border }]}>
                    <View style={styles.between}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={{ fontSize: 11, color: '#475569' }}>
                          <Text style={{ fontWeight: '700', color: palette.primary }}>Assigned: </Text>
                          {Math.round(slotAssigned.kcal)} kcal · {slotAssigned.salt.toFixed(1)}g salt · {Math.round(slotAssigned.fluid)}ml
                        </Text>
                        <Text style={{ fontSize: 11, color: '#0F172A' }}>
                          <Text style={{ fontWeight: '700' }}>Eaten: </Text>
                          {Math.round(mealKcal)} kcal · {mealSalt.toFixed(1)}g salt · {Math.round(mealFluid)}ml
                        </Text>
                      </View>
                      {!isFuture && pendingCount > 0 && (
                        <Pressable onPress={() => handleLogRemainingPlan(slot.value)} style={styles.logRemBtn}>
                          <Text style={[styles.logRemText, { color: palette.primary }]}>
                            Log remaining
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                )}

                {mealEntries.length === 0 ? (
                  <Text style={styles.metaText}>No items logged yet.</Text>
                ) : (
                  <View style={styles.entryList}>
                    {mealEntries.map((entry) => (
                      <View key={entry.id} style={styles.entryRow}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <View style={styles.entryTitleRow}>
                            <Text style={styles.entryName}>
                              {entry.name} ({entry.unit})
                            </Text>
                            {entry.salt_g >= HIGH_SALT_PER_SERVING_G && <Badge variant="warning" label="High salt" />}
                          </View>
                          <Text style={styles.metaText}>
                            {Math.round(entry.calories_kcal * entry.qty)} kcal · Salt {(entry.salt_g * entry.qty).toFixed(1)}g · Fluid {Math.round(entry.fluid_ml * entry.qty)}ml
                          </Text>
                        </View>
                        <View style={styles.stepper}>
                          {!isFuture && (
                            <Pressable onPress={() => adjustQty(entry.id, -1)} style={styles.stepBtnMinus}>
                              <Minus size={14} color={NEUTRALS.foreground} />
                            </Pressable>
                          )}
                          <Text style={styles.stepQty}>{entry.qty}</Text>
                          {!isFuture && (
                            <>
                              <Pressable
                                onPress={() => adjustQty(entry.id, 1)}
                                style={[styles.stepBtnPlus, { backgroundColor: palette.primary }]}
                              >
                                <Plus size={14} color="#FFFFFF" />
                              </Pressable>
                              <Pressable onPress={() => openEditEntry(entry)} style={styles.stepBtnMinus}>
                                <Pencil size={13} color={palette.mutedForeground} />
                              </Pressable>
                            </>
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      ) : (
        <View style={styles.listGap}>
          <SegmentedControl<RecallPeriod>
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
            ]}
          />
          <Card style={styles.cardGap}>
            <Text style={styles.cardTitle}>
              {period.charAt(0).toUpperCase() + period.slice(1)} calorie trend
            </Text>
            <BarChart
              data={period === 'daily' ? [{ value: Math.round(totals.calories_kcal), label: 'Today' }] : period === 'weekly' ? weeklyBars : monthlyBars}
              barWidth={22}
              spacing={16}
              roundedTop
              frontColor={palette.primary}
              noOfSections={4}
              height={160}
              hideRules={false}
              rulesColor="#E2E8F0"
              xAxisColor="#E2E8F0"
              yAxisColor="transparent"
              yAxisTextStyle={{ color: '#64748B', fontSize: 10 }}
              xAxisLabelTextStyle={{ color: '#64748B', fontSize: 11 }}
            />
          </Card>
        </View>
      )}

      {/* Food Delivery Style Meal Cart Modal */}
      <Modal visible={cartOpen} transparent animationType="slide" onRequestClose={() => setCartOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { maxHeight: '86%' }]}>
            <View style={styles.between}>
              <View style={styles.rowCenter}>
                <ShoppingBag size={18} color={palette.primary} />
                <Text style={styles.modalTitle}>
                  Add to {MEAL_TYPE_OPTIONS.find((m) => m.value === cartMealType)?.label}
                </Text>
              </View>
              <Pressable onPress={() => setCartOpen(false)}>
                <X size={20} color={NEUTRALS.foreground} />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Search size={15} color={palette.mutedForeground} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search food menu..."
                placeholderTextColor="#94A3B8"
                value={cartSearch}
                onChangeText={setCartSearch}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {[
                { id: 'all' as const, label: 'All' },
                { id: 'suggested' as const, label: 'Suggested' },
                { id: 'protein' as const, label: 'High Protein' },
                { id: 'low_salt' as const, label: 'Low Salt' },
                { id: 'fluids' as const, label: 'Fluids' },
              ].map((chip) => (
                <Pressable
                  key={chip.id}
                  onPress={() => setCartFilter(chip.id)}
                  style={[styles.presetChip, cartFilter === chip.id && { backgroundColor: palette.primary }]}
                >
                  <Text style={[styles.presetText, cartFilter === chip.id && { color: '#FFFFFF' }]}>
                    {chip.label}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setShowCustomForm((v) => !v)}
                style={[styles.presetChip, { borderWidth: 1, borderColor: palette.primary, backgroundColor: '#FFFFFF' }]}
              >
                <Text style={[styles.presetText, { color: palette.primary }]}>+ Custom</Text>
              </Pressable>
            </ScrollView>

            {showCustomForm && (
              <View style={{ gap: 8, backgroundColor: '#F8FAFC', padding: 10, borderRadius: 12 }}>
                <TextInput
                  style={[styles.searchBox, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }]}
                  placeholder="Custom food name"
                  value={customName}
                  onChangeText={setCustomName}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[styles.searchBox, { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }]}
                    placeholder="kcal"
                    keyboardType="numeric"
                    value={customKcal}
                    onChangeText={setCustomKcal}
                  />
                  <TextInput
                    style={[styles.searchBox, { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }]}
                    placeholder="Salt (g)"
                    keyboardType="decimal-pad"
                    value={customSalt}
                    onChangeText={setCustomSalt}
                  />
                  <Button size="sm" label="Add" onPress={addCustomToCart} />
                </View>
              </View>
            )}

            <ScrollView style={{ maxHeight: 280 }}>
              {filteredMenu.map((food) => {
                const inCart = cart.find((c) => c.food_id === food.id);
                return (
                  <View key={food.id} style={styles.libraryItem}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <View style={styles.entryTitleRow}>
                        <Text style={styles.entryName}>{food.name}</Text>
                        {suggestedIdsForCartMeal.has(food.id) && <Badge variant="secondary" label="Suggested" />}
                        {Number(food.salt_g) >= HIGH_SALT_PER_SERVING_G && <Badge variant="warning" label="High salt" />}
                      </View>
                      <Text style={styles.metaText}>
                        {food.calories_kcal} kcal/{food.serving_unit} · Salt {food.salt_g}g · Fluid {food.fluid_ml}ml
                      </Text>
                    </View>
                    {inCart ? (
                      <View style={[styles.cartPill, { backgroundColor: palette.secondary, borderColor: palette.border }]}>
                        <Pressable onPress={() => updateCartFoodQty(food, -1)} style={{ padding: 4 }}>
                          <Minus size={14} color={palette.primary} />
                        </Pressable>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: palette.primary, minWidth: 22, textAlign: 'center' }}>
                          {inCart.qty}
                        </Text>
                        <Pressable onPress={() => updateCartFoodQty(food, 1)} style={{ padding: 4 }}>
                          <Plus size={14} color={palette.primary} />
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => updateCartFoodQty(food, 1)}
                        style={[styles.addFoodOutline, { borderColor: palette.primary }]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: palette.primary }}>ADD</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10 }}>
              {cart.length > 0 && (
                <View style={styles.between}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                    {cartTotals.items} item(s) · {Math.round(cartTotals.kcal)} kcal
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '600',
                      color: projectedSalt > targets.salt_g || projectedFluid > targets.fluid_ml ? NEUTRALS.danger : '#64748B',
                    }}
                  >
                    After: {projectedSalt.toFixed(1)}/{targets.salt_g}g salt
                  </Text>
                </View>
              )}
              <Button
                label={savingCart ? 'Saving...' : `Save Meal (${cartTotals.items} items)`}
                disabled={cart.length === 0 || savingCart}
                onPress={saveCart}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Swap Food Entry Modal */}
      <Modal visible={Boolean(editingEntry)} transparent animationType="slide" onRequestClose={() => setEditingEntry(null)}>
        <View style={styles.modalBackdrop}>
          {editingEntry && (
            <View style={styles.modalSheet}>
              <View style={styles.between}>
                <Text style={styles.modalTitle}>Swap {editingEntry.name}</Text>
                <Pressable onPress={() => setEditingEntry(null)}>
                  <X size={20} color={NEUTRALS.foreground} />
                </Pressable>
              </View>

              <View style={{ gap: 6 }}>
                <Text style={styles.metaText}>Choose replacement food item</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {library.map((f) => (
                    <Pressable
                      key={f.id}
                      onPress={() => setEditFoodId(f.id)}
                      style={[
                        styles.presetChip,
                        editFoodId === f.id && { backgroundColor: palette.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          editFoodId === f.id && { color: '#FFFFFF' },
                        ]}
                      >
                        {f.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.between}>
                <Button variant="outline" size="sm" onPress={() => deleteEntry(editingEntry.id)} style={{ flexDirection: 'row', gap: 6 }}>
                  <Trash2 size={14} color={NEUTRALS.danger} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: NEUTRALS.danger }}>Delete</Text>
                </Button>
                <View style={styles.rowCenter}>
                  <Button variant="ghost" size="sm" label="Cancel" onPress={() => setEditingEntry(null)} />
                  <Button size="sm" label="Swap item" onPress={saveEditEntry} />
                </View>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F5F2' },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  askBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  noticeText: { fontSize: 12, fontWeight: '600' },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dateBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  dateLabel: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  cardGap: { gap: 10 },
  listGap: { gap: 12 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  compareRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compareLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  compareVal: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  mealTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  boldNum: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  metaText: { fontSize: 11, color: '#64748B' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  alertBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, padding: 10 },
  alertText: { fontSize: 11, fontWeight: '600', flex: 1 },
  waterBtn: { flexDirection: 'row', gap: 6, alignSelf: 'flex-start' },
  waterBtnText: { fontSize: 12, fontWeight: '700' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: '#F1F5F9' },
  copyText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  addBtnText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  planBox: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 6 },
  planHeading: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  logRemBtn: { backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  logRemText: { fontSize: 10, fontWeight: '700' },
  planChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  entryList: { gap: 8 },
  entryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10 },
  entryTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  entryName: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtnMinus: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  stepBtnPlus: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepQty: { width: 26, textAlign: 'center', fontSize: 13, fontWeight: '700', color: '#0F172A' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F1F5F9', borderRadius: 12, paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  presetChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F9' },
  presetText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  libraryItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  cartPill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 4, paddingVertical: 2 },
  addFoodOutline: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 5 },
});
