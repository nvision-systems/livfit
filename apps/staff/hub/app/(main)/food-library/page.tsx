'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Label,
} from '@livfit/ui';
import {
  dailyTargetsRepo,
  DEFAULT_DAILY_TARGET,
  dietPlanTemplatesRepo,
  foodLibraryRepo,
  isSupabaseConfigured,
  MEAL_TYPE_OPTIONS,
  SERVING_UNIT_OPTIONS,
  supabase,
  userRepository,
  type DietPlanTemplate,
  type DietPlanTemplateItem,
  type FoodLibraryInput,
  type FoodLibraryItem,
  type MealType,
  type ServingUnit,
} from '@livfit/lib';
import { Pencil, Plus, Save, Search, Trash2, Utensils, X } from 'lucide-react';

const EMPTY_FORM: FoodLibraryInput = {
  name: '',
  serving_unit: 'piece',
  calories_kcal: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
  salt_g: 0,
  fluid_ml: 0,
  is_active: true,
};

const DEMO_FOODS: FoodLibraryItem[] = [
  { id: 'demo-1', name: 'Idli', serving_unit: 'piece', calories_kcal: 60, protein_g: 2, carbs_g: 12, fat_g: 0.3, salt_g: 0.2, fluid_ml: 30, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-2', name: 'Sambar', serving_unit: 'bowl', calories_kcal: 130, protein_g: 6, carbs_g: 18, fat_g: 4, salt_g: 0.9, fluid_ml: 150, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-3', name: 'Biscuits', serving_unit: 'piece', calories_kcal: 35, protein_g: 0.6, carbs_g: 5.2, fat_g: 1.2, salt_g: 0.12, fluid_ml: 0, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-4', name: 'Buttermilk', serving_unit: 'glass', calories_kcal: 90, protein_g: 2, carbs_g: 14, fat_g: 3, salt_g: 0.4, fluid_ml: 200, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-5', name: 'Curd rice', serving_unit: 'bowl', calories_kcal: 320, protein_g: 9, carbs_g: 48, fat_g: 10, salt_g: 0.8, fluid_ml: 150, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-6', name: 'Samosa', serving_unit: 'piece', calories_kcal: 260, protein_g: 4, carbs_g: 30, fat_g: 14, salt_g: 0.6, fluid_ml: 10, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-7', name: 'Pasta', serving_unit: 'bowl', calories_kcal: 360, protein_g: 12, carbs_g: 62, fat_g: 7, salt_g: 0.8, fluid_ml: 80, is_active: true, created_by: null, created_at: '', updated_at: '' },
  { id: 'demo-8', name: 'Sprouts', serving_unit: 'bowl', calories_kcal: 120, protein_g: 9, carbs_g: 20, fat_g: 2, salt_g: 0.2, fluid_ml: 60, is_active: true, created_by: null, created_at: '', updated_at: '' },
];

export default function FoodLibraryPage() {
  const [items, setItems] = useState<FoodLibraryItem[]>(isSupabaseConfigured ? [] : DEMO_FOODS);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FoodLibraryInput>(EMPTY_FORM);
  const [canEdit, setCanEdit] = useState(true);
  const [defaults, setDefaults] = useState(DEFAULT_DAILY_TARGET);
  const [defaultsSaved, setDefaultsSaved] = useState(false);
  const [templates, setTemplates] = useState<DietPlanTemplate[]>([]);
  const [tplName, setTplName] = useState('');
  const [tplDays, setTplDays] = useState('');
  const [tplMeal, setTplMeal] = useState<MealType>('breakfast');
  const [tplFoodId, setTplFoodId] = useState('');
  const [tplQty, setTplQty] = useState('1');
  const [tplDraftItems, setTplDraftItems] = useState<DietPlanTemplateItem[]>([]);
  const [tplMsg, setTplMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const [t, tplList] = await Promise.all([
          dailyTargetsRepo.getGlobalDefault(),
          dietPlanTemplatesRepo.list(),
        ]);
        if (!active) return;
        setTemplates(tplList);
        if (!t) return;
        setDefaults({
          calories_kcal: Number(t.calories_kcal),
          protein_g: Number(t.protein_g),
          carbs_g: Number(t.carbs_g),
          fat_g: Number(t.fat_g),
          salt_g: Number(t.salt_g),
          fluid_ml: Number(t.fluid_ml),
        });
      } catch (err) {
        console.error('Failed to load default targets/templates:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const addDraftTemplateItem = () => {
    const food = items.find((f) => f.id === (tplFoodId || items[0]?.id));
    const qty = Math.max(1, Math.round(parseFloat(tplQty) || 1));
    if (!food) return;
    setTplDraftItems((prev) => [
      ...prev,
      {
        meal_type: tplMeal,
        food_id: food.id,
        food_name_snapshot: food.name,
        serving_unit_snapshot: food.serving_unit,
        quantity: qty,
      },
    ]);
  };

  const saveTemplate = async () => {
    const name = tplName.trim();
    if (!name || tplDraftItems.length === 0) {
      setTplMsg('Enter a template name and add at least one item.');
      return;
    }
    setTplMsg(null);
    try {
      const days = tplDays.trim() ? parseInt(tplDays.trim(), 10) : null;
      if (isSupabaseConfigured) {
        const { data: me } = await supabase.auth.getUser();
        const created = await dietPlanTemplatesRepo.create({
          name,
          duration_days: days && days > 0 ? days : null,
          items: tplDraftItems,
          created_by: me.user?.id ?? null,
        });
        setTemplates((prev) => [created, ...prev]);
      } else {
        setTemplates((prev) => [
          {
            id: `tpl-${Date.now()}`,
            name,
            description: null,
            duration_days: days && days > 0 ? days : null,
            items: tplDraftItems,
            created_by: null,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      setTplName('');
      setTplDays('');
      setTplDraftItems([]);
      setTplMsg(`Saved template "${name}".`);
    } catch (err) {
      setTplMsg(err instanceof Error ? err.message : 'Unable to save template.');
    }
  };

  const deleteTemplate = async (id: string) => {
    try {
      if (isSupabaseConfigured) await dietPlanTemplatesRepo.remove(id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setTplMsg(err instanceof Error ? err.message : 'Unable to delete template.');
    }
  };

  const saveDefaults = async () => {
    if (isSupabaseConfigured) {
      await dailyTargetsRepo.upsertGlobalDefault(defaults);
    }
    setDefaultsSaved(true);
    setTimeout(() => setDefaultsSaved(false), 2500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const profile = await userRepository.getCurrentProfile();
        if (!active || !profile?.role) return;
        const role = String(profile.role).toLowerCase();
        setCanEdit(['nutritionist', 'client_admin', 'platform_admin'].includes(role));
      } catch {
        // Leave default in preview
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const data = await foodLibraryRepo.list(undefined, true);
        if (active) setItems(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load food library.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.serving_unit.toLowerCase().includes(q)
    );
  }, [items, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (item: FoodLibraryItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      serving_unit: item.serving_unit,
      calories_kcal: Number(item.calories_kcal),
      protein_g: Number(item.protein_g),
      carbs_g: Number(item.carbs_g),
      fat_g: Number(item.fat_g),
      salt_g: Number(item.salt_g),
      fluid_ml: Number(item.fluid_ml),
      is_active: item.is_active,
    });
    setError(null);
    setModalOpen(true);
  };

  const setNum = (field: keyof FoodLibraryInput, raw: string) => {
    const value = raw === '' ? 0 : Math.max(0, Number(raw));
    setForm((prev) => ({ ...prev, [field]: Number.isFinite(value) ? value : 0 }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Food name is required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload: FoodLibraryInput = { ...form, name: form.name.trim() };

      if (!isSupabaseConfigured) {
        if (editingId) {
          setItems((prev) =>
            prev.map((it) => (it.id === editingId ? { ...it, ...payload } : it))
          );
        } else {
          setItems((prev) => [
            {
              id: `demo-${Date.now()}`,
              ...payload,
              is_active: true,
              created_by: null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            ...prev,
          ]);
        }
        setModalOpen(false);
        return;
      }

      if (editingId) {
        const updated = await foodLibraryRepo.update(editingId, payload);
        setItems((prev) => prev.map((it) => (it.id === editingId ? updated : it)));
      } else {
        const created = await foodLibraryRepo.create(payload);
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save food item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: FoodLibraryItem) => {
    if (!window.confirm(`Remove "${item.name}" from the food library?`)) return;
    try {
      if (isSupabaseConfigured) {
        await foodLibraryRepo.remove(item.id);
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove food item.');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Food Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage nutrition values per single serving unit — including salt and fluid limits.
          </p>
        </div>
        {canEdit ? (
          <Button onClick={openCreate} className="gap-2 self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            Add food
          </Button>
        ) : (
          <Badge variant="outline" className="self-start sm:self-auto">
            Read-only
          </Badge>
        )}
      </div>

      {!isSupabaseConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Preview mode: Supabase environment keys are not configured yet. Changes stay in local memory.
        </div>
      )}

      {error && !modalOpen && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Default Daily Nutrition Targets */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Default daily targets</h2>
            <p className="text-xs text-muted-foreground">
              Applied to all donors and recipients unless overridden on their profile.
            </p>
          </div>
          {defaultsSaved && <Badge variant="secondary">Saved</Badge>}
        </div>
        <CardContent className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { key: 'calories_kcal', label: 'Calories' },
              { key: 'protein_g', label: 'Protein (g)' },
              { key: 'carbs_g', label: 'Carbs (g)' },
              { key: 'fat_g', label: 'Fat (g)' },
              { key: 'salt_g', label: 'Salt (g)' },
              { key: 'fluid_ml', label: 'Fluid (ml)' },
            ].map((field) => (
              <div key={field.key} className="space-y-1.5">
                <Label htmlFor={`def-${field.key}`}>{field.label}</Label>
                <Input
                  id={`def-${field.key}`}
                  type="number"
                  step="any"
                  disabled={!canEdit}
                  value={defaults[field.key as keyof typeof defaults]}
                  onChange={(e) =>
                    setDefaults((prev) => ({
                      ...prev,
                      [field.key]: Number(e.target.value || 0),
                    }))
                  }
                />
              </div>
            ))}
          </div>
          {canEdit && (
            <div className="flex justify-end">
              <Button size="sm" onClick={saveDefaults} className="gap-1.5">
                <Save className="h-4 w-4" />
                Save defaults
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reusable Plan Templates */}
      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Reusable plan templates</h2>
            <p className="text-xs text-muted-foreground">
              Save a diet template once and apply it to any patient in 1 click on their Diet tab.
            </p>
          </div>
          <Badge variant="secondary">{templates.length} saved</Badge>
        </div>
        <CardContent className="space-y-4 p-6">
          {canEdit && (
            <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <Input
                  placeholder="Template name (e.g. Soft Diet Phase)"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                />
                <Input
                  type="number"
                  min="1"
                  placeholder="Days (optional)"
                  value={tplDays}
                  onChange={(e) => setTplDays(e.target.value)}
                />
              </div>
              {items.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-[150px_1fr_80px_auto]">
                  <select
                    value={tplMeal}
                    onChange={(e) => setTplMeal(e.target.value as MealType)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    {MEAL_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <select
                    value={tplFoodId || items[0]?.id || ''}
                    onChange={(e) => setTplFoodId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    {items.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.calories_kcal} kcal/{f.serving_unit})
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={tplQty}
                    onChange={(e) => setTplQty(e.target.value)}
                    className="h-9 text-xs"
                  />
                  <Button size="sm" variant="outline" onClick={addDraftTemplateItem} className="h-9 gap-1 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Add item
                  </Button>
                </div>
              )}
              {tplDraftItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tplDraftItems.map((it, idx) => (
                    <Badge key={`${it.food_id}-${idx}`} variant="outline" className="gap-1">
                      {it.meal_type.replace('_', ' ')}: {it.food_name_snapshot} × {it.quantity}
                      <button
                        type="button"
                        onClick={() => setTplDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="ml-1 text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{tplMsg ?? ' '}</span>
                <Button size="sm" onClick={saveTemplate} className="gap-1.5">
                  <Save className="h-4 w-4" /> Save template
                </Button>
              </div>
            </div>
          )}

          {templates.length === 0 ? (
            <p className="text-xs text-muted-foreground">No templates saved yet.</p>
          ) : (
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {templates.map((tpl) => (
                <div key={tpl.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-foreground">
                      {tpl.name}{' '}
                      <span className="text-xs font-normal text-muted-foreground">
                        · {tpl.duration_days ? `${tpl.duration_days} days` : 'Ongoing'} · {tpl.items.length} item(s)
                      </span>
                    </p>
                  </div>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => deleteTemplate(tpl.id)}
                      aria-label={`Delete template ${tpl.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by food name or unit..."
                className="pl-9"
              />
            </div>
            <Badge variant="secondary" className="self-start sm:self-auto">
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Food</th>
                  <th className="px-4 py-3">Per</th>
                  <th className="px-4 py-3 text-right">kcal</th>
                  <th className="px-4 py-3 text-right">Protein (g)</th>
                  <th className="px-4 py-3 text-right">Carbs (g)</th>
                  <th className="px-4 py-3 text-right">Fat (g)</th>
                  <th className="px-4 py-3 text-right">Salt (g)</th>
                  <th className="px-4 py-3 text-right">Fluid (ml)</th>
                  {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {loading ? (
                  <tr>
                    <td colSpan={canEdit ? 9 : 8} className="px-4 py-12 text-center text-muted-foreground">
                      Loading food library...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 9 : 8} className="px-4 py-12 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-muted-foreground">
                        <Utensils className="h-8 w-8 opacity-40" />
                        <p className="font-medium text-foreground">No foods found</p>
                        <p className="text-xs">Try a different search term or add a new item.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium text-foreground">{item.name}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="capitalize">
                          {item.serving_unit}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.calories_kcal}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.protein_g}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.carbs_g}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.fat_g}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.salt_g}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{item.fluid_ml}</td>
                      {canEdit && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEdit(item)}
                              aria-label={`Edit ${item.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(item)}
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="food-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <Card className="w-full max-w-xl shadow-xl">
            <form onSubmit={handleSubmit}>
              <div className="flex items-start justify-between border-b border-border px-6 py-4">
                <div>
                  <h2 id="food-modal-title" className="text-lg font-semibold text-foreground">
                    {editingId ? 'Edit food item' : 'Add food item'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    All fields are required. Enter values for one serving unit.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <CardContent className="space-y-4 p-6">
                {error && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="food-name">Food name</Label>
                    <Input
                      id="food-name"
                      required
                      placeholder="e.g. Idli"
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="serving-unit">Values are per</Label>
                    <select
                      id="serving-unit"
                      value={form.serving_unit}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, serving_unit: e.target.value as ServingUnit }))
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {SERVING_UNIT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="food-kcal">Calories (kcal)</Label>
                    <Input
                      id="food-kcal"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.calories_kcal}
                      onChange={(e) => setNum('calories_kcal', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="food-protein">Protein (g)</Label>
                    <Input
                      id="food-protein"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.protein_g}
                      onChange={(e) => setNum('protein_g', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="food-carbs">Carbs (g)</Label>
                    <Input
                      id="food-carbs"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.carbs_g}
                      onChange={(e) => setNum('carbs_g', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="food-fat">Fat (g)</Label>
                    <Input
                      id="food-fat"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.fat_g}
                      onChange={(e) => setNum('fat_g', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="food-salt">Salt (g)</Label>
                    <Input
                      id="food-salt"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.salt_g}
                      onChange={(e) => setNum('salt_g', e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="food-fluid">Fluid (ml)</Label>
                    <Input
                      id="food-fluid"
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={form.fluid_ml}
                      onChange={(e) => setNum('fluid_ml', e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>

              <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Submit food'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
