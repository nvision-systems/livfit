'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, CardContent } from '@livfit/ui';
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
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type DietMode = 'log' | 'recall';
type RecallPeriod = 'daily' | 'weekly' | 'monthly';
type MenuFilter = 'all' | 'suggested' | 'protein' | 'low_salt' | 'fluids';

interface FoodEntry {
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
  { id: 'f4', name: 'Sprouts', serving_unit: 'bowl', calories_kcal: 120, protein_g: 9, carbs_g: 20, fat_g: 2, salt_g: 0.2, fluid_ml: 60, is_active: true, created_by: null, created_at: '' , updated_at: ''},
  { id: 'f5', name: 'Buttermilk', serving_unit: 'glass', calories_kcal: 90, protein_g: 2, carbs_g: 14, fat_g: 3, salt_g: 0.4, fluid_ml: 200, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f6', name: 'Paneer bhurji', serving_unit: 'bowl', calories_kcal: 240, protein_g: 16, carbs_g: 6, fat_g: 17, salt_g: 0.5, fluid_ml: 40, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'f7', name: 'Water', serving_unit: 'glass', calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, salt_g: 0, fluid_ml: 200, is_active: true, created_by: null, created_at: '', updated_at: '' },
];

const INITIAL_ENTRIES: FoodEntry[] = [
  { id: 'e1', food_id: 'f1', meal_type: 'breakfast', name: 'Idli', unit: 'piece', qty: 3, calories_kcal: 60, protein_g: 2, carbs_g: 12, fat_g: 0.3, salt_g: 0.2, fluid_ml: 30 },
  { id: 'e2', food_id: 'f2', meal_type: 'breakfast', name: 'Sambar', unit: 'bowl', qty: 1, calories_kcal: 130, protein_g: 6, carbs_g: 18, fat_g: 4, salt_g: 0.9, fluid_ml: 150 },
  { id: 'e3', food_id: 'f5', meal_type: 'morning_snack', name: 'Buttermilk', unit: 'glass', qty: 1, calories_kcal: 90, protein_g: 2, carbs_g: 14, fat_g: 3, salt_g: 0.4, fluid_ml: 200 },
  { id: 'e4', food_id: 'f3', meal_type: 'lunch', name: 'Curd rice', unit: 'bowl', qty: 1, calories_kcal: 320, protein_g: 9, carbs_g: 48, fat_g: 10, salt_g: 0.8, fluid_ml: 150 },
];

const YESTERDAY_PREVIEW_ENTRIES: FoodEntry[] = [
  { id: 'y1', food_id: null, meal_type: 'breakfast', name: 'Dosa', unit: 'piece', qty: 2, calories_kcal: 135, protein_g: 3, carbs_g: 22, fat_g: 4, salt_g: 0.4, fluid_ml: 20 },
  { id: 'y2', food_id: null, meal_type: 'lunch', name: 'Dal rice', unit: 'bowl', qty: 1, calories_kcal: 360, protein_g: 12, carbs_g: 56, fat_g: 8, salt_g: 0.7, fluid_ml: 180 },
  { id: 'y3', food_id: null, meal_type: 'dinner', name: 'Chapati', unit: 'piece', qty: 2, calories_kcal: 120, protein_g: 4, carbs_g: 20, fat_g: 3, salt_g: 0.2, fluid_ml: 10 },
];

const PREVIEW_PLAN: MealPlanItem[] = [
  { id: 'p1', patient_id: 'preview', meal_type: 'breakfast', food_id: 'f1', food_name_snapshot: 'Idli', serving_unit_snapshot: 'piece', quantity: 3, notes: null, assigned_by: null, created_at: '' },
  { id: 'p2', patient_id: 'preview', meal_type: 'breakfast', food_id: 'f2', food_name_snapshot: 'Sambar', serving_unit_snapshot: 'bowl', quantity: 1, notes: null, assigned_by: null, created_at: '' },
  { id: 'p3', patient_id: 'preview', meal_type: 'dinner', food_id: 'f4', food_name_snapshot: 'Sprouts', serving_unit_snapshot: 'bowl', quantity: 1, notes: null, assigned_by: null, created_at: '' },
];

const WEEKLY_DATA = [
  { label: 'Mon', kcal: 1950 },
  { label: 'Tue', kcal: 2100 },
  { label: 'Wed', kcal: 1820 },
  { label: 'Thu', kcal: 2040 },
  { label: 'Fri', kcal: 1635 },
  { label: 'Sat', kcal: 1980 },
  { label: 'Sun', kcal: 2150 },
];

const MONTHLY_DATA = [
  { label: 'Wk 1', kcal: 1910 },
  { label: 'Wk 2', kcal: 2050 },
  { label: 'Wk 3', kcal: 1980 },
  { label: 'Wk 4', kcal: 1950 },
];

function formatDateLabel(date: Date): string {
  const today = new Date();
  const label = formatDisplayDate(date);
  return date.toDateString() === today.toDateString() ? `Today, ${label}` : label;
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

function isPlanItemEaten(item: MealPlanItem, mealEntries: FoodEntry[]): boolean {
  return mealEntries.some(
    (e) =>
      (e.food_id && e.food_id === item.food_id) ||
      e.name.trim().toLowerCase() === item.food_name_snapshot.trim().toLowerCase()
  );
}

export default function PatientNutritionPage() {
  const [mode, setMode] = useState<DietMode>('log');
  const [period, setPeriod] = useState<RecallPeriod>('weekly');
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [entries, setEntries] = useState<FoodEntry[]>(isSupabaseConfigured ? [] : INITIAL_ENTRIES);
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
  const [weeklyData, setWeeklyData] = useState(isSupabaseConfigured ? [] as { label: string; kcal: number }[] : WEEKLY_DATA);
  const [monthlyData, setMonthlyData] = useState(isSupabaseConfigured ? [] as { label: string; kcal: number }[] : MONTHLY_DATA);
  const [notice, setNotice] = useState<string | null>(null);

  // Edit entry modal
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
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
  const [customFluid, setCustomFluid] = useState('');

  const dateKey = toLocalDateKey(selectedDate);
  const todayKey = toLocalDateKey(new Date());
  const isTodayOrFuture = isSameOrAfterToday(selectedDate);
  const isFuture = isFutureDate(selectedDate);

  const [previewByDate, setPreviewByDate] = useState<Record<string, FoodEntry[]>>(() => {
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
      setWeeklyData(
        weekly.slice().reverse().map((w) => ({ label: w.week_start.slice(5), kcal: Math.round(Number(w.avg_calories_kcal)) }))
      );
      setMonthlyData(
        monthly.slice().reverse().map((m) => ({ label: m.month_start.slice(0, 7), kcal: Math.round(Number(m.avg_calories_kcal)) }))
      );
    } catch (err) {
      console.error('Failed to load nutrition data:', err);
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
    if (isFuture) {
      flashNotice('Future dates cannot be edited.');
      return;
    }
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
      const next = prev
        .map((e) => (e.id === id ? { ...e, qty: nextQty } : e))
        .filter((e) => e.qty > 0);
      if (!isSupabaseConfigured) setPreviewByDate((map) => ({ ...map, [dateKey]: next }));
      return next;
    });
  };

  const openCart = (mealType: MealType) => {
    if (isFuture) {
      flashNotice('Cannot log food for a future date.');
      return;
    }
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
        fluid_ml: parseFloat(customFluid) || 0,
      },
    ]);
    setCustomName('');
    setCustomKcal('');
    setCustomSalt('');
    setCustomFluid('');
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
                    protein_g: item.protein_g * item.qty,
                    carbs_g: item.carbs_g * item.qty,
                    fat_g: item.fat_g * item.qty,
                    salt_g: item.salt_g * item.qty,
                    fluid_ml: item.fluid_ml * item.qty,
                  }
                : {}),
            })
          )
        );
        await loadForDate();
      } else {
        const added: FoodEntry[] = cart.map((item, idx) => ({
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
      flashNotice(`Saved ${cart.length} item(s) to ${cartMealType.replace('_', ' ')}.`);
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
      const next: FoodEntry[] = [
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
        flashNotice(`Logged ${pending.length} remaining assigned item(s).`);
      } catch (err) {
        console.error('Failed to log remaining plan:', err);
      }
      return;
    }
    const added: FoodEntry[] = pending.map((item, idx) => {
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
    flashNotice(`Logged ${pending.length} remaining assigned item(s).`);
  };

  const openEditEntry = (entry: FoodEntry) => {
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
    const swappedFood = editFoodId && editFoodId !== editingEntry.food_id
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

  const kcalPct = assignedDayTotals.kcal > 0 ? Math.min(100, Math.round((totals.calories_kcal / assignedDayTotals.kcal) * 100)) : 0;
  const saltRatio = assignedDayTotals.salt > 0 ? totals.salt_g / assignedDayTotals.salt : 0;
  const fluidRatio = assignedDayTotals.fluid > 0 ? totals.fluid_ml / assignedDayTotals.fluid : 0;
  const saltLeft = Math.max(0, assignedDayTotals.salt - totals.salt_g);
  const fluidLeft = Math.max(0, assignedDayTotals.fluid - totals.fluid_ml);
  const projectedSalt = totals.salt_g + cartTotals.salt;
  const projectedFluid = totals.fluid_ml + cartTotals.fluid;

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Diet</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter meals with the Meal Cart, track assigned vs eaten, and view nutrition metrics.
          </p>
          {activePlan && (() => {
            const prog = getDietPlanProgress(activePlan);
            return (
              <div className="mt-2.5 max-w-sm space-y-1.5 rounded-xl border border-primary/20 bg-secondary/60 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-semibold text-foreground">{activePlan.name}</span>
                  <span className="shrink-0 font-bold tabular-nums text-primary">
                    {prog.totalDays !== null ? `Day ${prog.currentDay} of ${prog.totalDays}` : `Day ${prog.currentDay}`}
                  </span>
                </div>
                {prog.percent !== null && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/80">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${prog.percent}%` }} />
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{prog.endDateLabel ? `Ends ${prog.endDateLabel}` : 'Ongoing plan'}</span>
                  {prog.percent !== null && <span className="tabular-nums font-semibold text-primary">{prog.percent}%</span>}
                </div>
              </div>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant={mode === 'log' ? 'default' : 'outline'} size="sm" onClick={() => setMode('log')}>
            Food Entry
          </Button>
          <Button variant={mode === 'recall' ? 'default' : 'outline'} size="sm" onClick={() => setMode('recall')}>
            Metrics
          </Button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-primary/20 bg-secondary px-4 py-2 text-xs font-medium text-primary">
          {notice}
        </div>
      )}

      {mode === 'log' && (
        <>
          <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5">
            <Button variant="ghost" size="icon" onClick={() => shiftDate(-1)} aria-label="Previous day">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-semibold text-foreground">{formatDateLabel(selectedDate)}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => shiftDate(1)}
              disabled={isTodayOrFuture}
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Card className="border-border/60 shadow-sm">
            <CardContent className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-foreground">Assigned vs Eaten</span>
                  <span className="ml-2 text-xs text-muted-foreground">({assignedDayTotals.source})</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={handleQuickWater}
                  disabled={isFuture}
                >
                  <Droplets className="h-3.5 w-3.5 text-sky-700" />
                  +200 ml water
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    label: 'Calories',
                    eaten: `${Math.round(totals.calories_kcal)} kcal`,
                    assigned: `${Math.round(assignedDayTotals.kcal)} kcal`,
                    pct: kcalPct,
                    bar: 'bg-primary',
                    sub: totals.calories_kcal >= assignedDayTotals.kcal ? 'Target reached' : `${Math.round(assignedDayTotals.kcal - totals.calories_kcal)} kcal left`,
                    warn: false,
                    over: false,
                  },
                  {
                    label: 'Salt',
                    eaten: `${totals.salt_g.toFixed(1)} g`,
                    assigned: `${assignedDayTotals.salt.toFixed(1)} g`,
                    pct: Math.min(100, Math.round(saltRatio * 100)),
                    bar: saltRatio >= 1 ? 'bg-rose-600' : saltRatio >= 0.8 ? 'bg-amber-600' : 'bg-amber-500',
                    sub: saltRatio >= 1 ? 'Over limit' : `${saltLeft.toFixed(1)} g left`,
                    warn: saltRatio >= 0.8 && saltRatio < 1,
                    over: saltRatio >= 1,
                  },
                  {
                    label: 'Fluid',
                    eaten: `${Math.round(totals.fluid_ml)} ml`,
                    assigned: `${Math.round(assignedDayTotals.fluid)} ml`,
                    pct: Math.min(100, Math.round(fluidRatio * 100)),
                    bar: fluidRatio >= 1 ? 'bg-rose-600' : fluidRatio >= 0.8 ? 'bg-amber-600' : 'bg-sky-600',
                    sub: fluidRatio >= 1 ? 'Over limit' : `${Math.round(fluidLeft)} ml left`,
                    warn: fluidRatio >= 0.8 && fluidRatio < 1,
                    over: fluidRatio >= 1,
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className={`space-y-2 rounded-xl border p-3.5 ${
                      m.over
                        ? 'border-rose-200 bg-rose-50/70'
                        : m.warn
                        ? 'border-amber-200 bg-amber-50/70'
                        : 'border-border/60 bg-muted/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted-foreground">{m.label}</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          m.over ? 'text-rose-700' : m.warn ? 'text-amber-800' : 'text-muted-foreground'
                        }`}
                      >
                        {m.sub}
                      </span>
                    </div>
                    <p className="text-sm font-bold tabular-nums text-foreground">
                      {m.eaten} <span className="font-normal text-muted-foreground">/ {m.assigned}</span>
                    </p>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className={`h-full rounded-full transition-all ${m.bar}`} style={{ width: `${m.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Protein {totals.protein_g.toFixed(1)}/{targets.protein_g}g</Badge>
                <Badge variant="secondary">Carbs {totals.carbs_g.toFixed(0)}/{targets.carbs_g}g</Badge>
                <Badge variant="secondary">Fat {totals.fat_g.toFixed(1)}/{targets.fat_g}g</Badge>
              </div>

              {(saltRatio >= 0.8 || fluidRatio >= 0.8) && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    saltRatio >= 1 || fluidRatio >= 1
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {saltRatio >= 1
                      ? 'You have exceeded your daily salt limit.'
                      : saltRatio >= 0.8
                      ? `Approaching your daily salt limit (${saltLeft.toFixed(1)} g remaining).`
                      : fluidRatio >= 1
                      ? 'You have exceeded your daily fluid target.'
                      : `Approaching your daily fluid limit (${Math.round(fluidLeft)} ml remaining).`}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {mode === 'log' ? (
        <div className="grid gap-4 lg:grid-cols-2">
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
              <Card key={slot.value} className="border-border/60 shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-foreground">{slot.label}</h2>
                      <span className="text-xs font-medium text-muted-foreground">
                        {Math.round(mealKcal)} kcal
                      </span>
                      {assignedItems.length > 0 && (
                        <Badge
                          variant={pendingCount === 0 ? 'secondary' : 'outline'}
                          className={
                            pendingCount === 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'border-amber-300 bg-amber-50 text-amber-800'
                          }
                        >
                          {eatenCount}/{assignedItems.length} assigned eaten
                        </Badge>
                      )}
                    </div>
                    {!isFuture && (
                      <Button size="sm" className="h-8 gap-1 px-2.5 text-xs" onClick={() => openCart(slot.value)}>
                        <Plus className="h-3.5 w-3.5" />
                        Add food
                      </Button>
                    )}
                  </div>

                  {/* Assigned vs Eaten Numeric Comparison */}
                  {assignedItems.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-secondary/50 px-3 py-2 text-xs">
                      <div className="space-y-0.5 tabular-nums">
                        <p className="text-muted-foreground">
                          <span className="font-semibold text-primary">Assigned:</span>{' '}
                          {Math.round(slotAssigned.kcal)} kcal · {slotAssigned.salt.toFixed(1)} g salt · {Math.round(slotAssigned.fluid)} ml
                        </p>
                        <p className="text-foreground">
                          <span className="font-semibold">Eaten:</span>{' '}
                          {Math.round(mealKcal)} kcal · {mealSalt.toFixed(1)} g salt · {Math.round(mealFluid)} ml
                        </p>
                      </div>
                      {!isFuture && pendingCount > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-[11px]"
                          onClick={() => handleLogRemainingPlan(slot.value)}
                        >
                          Log remaining
                        </Button>
                      )}
                    </div>
                  )}

                  {mealEntries.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No items logged yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {mealEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2.5"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-medium text-foreground">
                                {entry.name} ({entry.unit})
                              </p>
                              {entry.salt_g >= HIGH_SALT_PER_SERVING_G && (
                                <Badge variant="outline" className="border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-800">
                                  High salt
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {Math.round(entry.calories_kcal * entry.qty)} kcal · Salt{' '}
                              {(entry.salt_g * entry.qty).toFixed(1)}g · Fluid{' '}
                              {Math.round(entry.fluid_ml * entry.qty)}ml
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              disabled={isFuture}
                              onClick={() => adjustQty(entry.id, -1)}
                              aria-label={`Decrease ${entry.name}`}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </Button>
                            <span className="w-7 text-center text-sm font-bold tabular-nums">
                              {entry.qty}
                            </span>
                            <Button
                              size="icon"
                              className="h-8 w-8"
                              disabled={isFuture}
                              onClick={() => adjustQty(entry.id, 1)}
                              aria-label={`Increase ${entry.name}`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                            {!isFuture && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                onClick={() => openEditEntry(entry)}
                                aria-label={`Edit ${entry.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? 'secondary' : 'outline'}
                onClick={() => setPeriod(p)}
                className="capitalize"
              >
                {p}
              </Button>
            ))}
          </div>

          <Card className="border-border/60 shadow-sm">
            <CardContent className="p-6">
              <p className="mb-4 text-sm font-semibold capitalize text-foreground">
                {period} calorie trend (kcal)
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={
                      period === 'daily'
                        ? [{ label: 'Today', kcal: Math.round(totals.calories_kcal) }]
                        : period === 'weekly'
                        ? weeklyData
                        : monthlyData
                    }
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="kcal" fill="#0B4F33" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Food Delivery Style Meal Cart Modal */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden border-border shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-primary" />
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Add to {MEAL_TYPE_OPTIONS.find((m) => m.value === cartMealType)?.label}
                  </h3>
                  <p className="text-xs text-muted-foreground">Build your meal and review salt/fluid impact before saving.</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setCartOpen(false)} aria-label="Close meal cart">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-3 border-b border-border px-5 py-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  value={cartSearch}
                  onChange={(e) => setCartSearch(e.target.value)}
                  placeholder="Search foods (e.g. Idli, Dal, Sprouts)..."
                  className="flex h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: 'All' },
                  { id: 'suggested' as const, label: 'Suggested' },
                  { id: 'protein' as const, label: 'High Protein' },
                  { id: 'low_salt' as const, label: 'Low Salt' },
                  { id: 'fluids' as const, label: 'Fluids' },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setCartFilter(chip.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      cartFilter === chip.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowCustomForm((v) => !v)}
                  className="ml-auto rounded-full border border-dashed border-primary/40 px-3 py-1 text-xs font-semibold text-primary hover:bg-secondary"
                >
                  + Ate something else?
                </button>
              </div>

              {showCustomForm && (
                <div className="grid gap-2 rounded-xl border border-border bg-muted/40 p-3 sm:grid-cols-5">
                  <input
                    placeholder="Food name"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs sm:col-span-2"
                  />
                  <input
                    type="number"
                    placeholder="kcal"
                    value={customKcal}
                    onChange={(e) => setCustomKcal(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Salt (g)"
                    value={customSalt}
                    onChange={(e) => setCustomSalt(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                  />
                  <Button size="sm" onClick={addCustomToCart} className="h-9 text-xs">
                    Add
                  </Button>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-5 py-3">
              {filteredMenu.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No matching foods. Try &ldquo;+ Ate something else?&rdquo; above.
                </p>
              ) : (
                filteredMenu.map((food) => {
                  const inCart = cart.find((c) => c.food_id === food.id);
                  return (
                    <div
                      key={food.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-foreground">{food.name}</span>
                          {suggestedIdsForCartMeal.has(food.id) && (
                            <Badge variant="secondary" className="text-[10px]">Suggested</Badge>
                          )}
                          {Number(food.salt_g) >= HIGH_SALT_PER_SERVING_G && (
                            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-[10px] text-amber-800">
                              High salt
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {food.calories_kcal} kcal / {food.serving_unit} · Protein {food.protein_g}g · Salt {food.salt_g}g · Fluid {food.fluid_ml}ml
                        </p>
                      </div>
                      {inCart ? (
                        <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/30 bg-secondary px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => updateCartFoodQty(food, -1)}
                            className="p-0.5 text-primary"
                            aria-label={`Remove ${food.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-primary">
                            {inCart.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartFoodQty(food, 1)}
                            className="p-0.5 text-primary"
                            aria-label={`Add more ${food.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 border-primary/40 text-xs font-bold text-primary"
                          onClick={() => updateCartFoodQty(food, 1)}
                        >
                          ADD
                        </Button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="space-y-2.5 border-t border-border bg-muted/30 px-5 py-4">
              {cart.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    Cart: {cartTotals.items} item(s) · {Math.round(cartTotals.kcal)} kcal
                  </span>
                  <span
                    className={
                      projectedSalt > targets.salt_g || projectedFluid > targets.fluid_ml
                        ? 'font-semibold text-rose-700'
                        : 'text-muted-foreground'
                    }
                  >
                    After meal: {projectedSalt.toFixed(1)}/{targets.salt_g}g salt · {Math.round(projectedFluid)}/{targets.fluid_ml}ml fluid
                  </span>
                </div>
              )}
              <Button
                className="w-full"
                disabled={cart.length === 0 || savingCart}
                onClick={saveCart}
              >
                {savingCart ? 'Saving meal...' : `Save Meal (${cartTotals.items} items)`}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Swap Food Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <Card className="w-full max-w-md border-border shadow-xl">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground">
                  Swap {editingEntry.name}
                </h3>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingEntry(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-food" className="text-xs font-medium text-muted-foreground">
                  Choose replacement food item
                </label>
                <select
                  id="edit-food"
                  value={editFoodId}
                  onChange={(e) => setEditFoodId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Keep &ldquo;{editingEntry.name}&rdquo;</option>
                  {library.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.calories_kcal} kcal/{f.serving_unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-destructive hover:text-destructive"
                  onClick={() => deleteEntry(editingEntry.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setEditingEntry(null)}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={saveEditEntry}>
                    Swap item
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
