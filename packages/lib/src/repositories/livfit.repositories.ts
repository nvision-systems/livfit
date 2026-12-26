import { supabase } from '../supabase/client';
import type {
  AssignedWorkout,
  AuditLog,
  DailyTarget,
  DietDailyTotals,
  DietMonthlyTotals,
  DietPlanTemplate,
  DietPlanTemplateItem,
  DietPlanV2,
  DietWeeklyTotals,
  FoodLibraryInput,
  FoodLibraryItem,
  FoodLog,
  HelpRequestStatus,
  MealPlanItem,
  MealType,
  MeldRecord,
  AppNotification,
  SupportMessage,
  SupportThread,
  UserOverview,
  WorkoutCategory,
  WorkoutDailyTotals,
  WorkoutIntensity,
  WorkoutLogV2,
  WorkoutMonthlyTotals,
  WorkoutVideo,
  WorkoutVideoInput,
  WorkoutWeeklyTotals,
} from '../schema.types';
import { extractYouTubeVideoId } from '../schema.types';

export const foodLibraryRepo = {
  async list(search?: string, includeInactive = false): Promise<FoodLibraryItem[]> {
    let query = supabase
      .from('food_library')
      .select('id, name, serving_unit, calories_kcal, protein_g, carbs_g, fat_g, salt_g, fluid_ml, is_active')
      .order('name', { ascending: true })
      .limit(200);
    if (!includeInactive) query = query.eq('is_active', true);
    if (search?.trim()) query = query.ilike('name', `%${search.trim()}%`);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as FoodLibraryItem[];
  },
  async create(input: FoodLibraryInput): Promise<FoodLibraryItem> {
    const { data, error } = await supabase.from('food_library').insert({ ...input, is_active: input.is_active ?? true }).select().single();
    if (error) throw error;
    return data as FoodLibraryItem;
  },
  async update(id: string, input: Partial<FoodLibraryInput>): Promise<FoodLibraryItem> {
    const { data, error } = await supabase.from('food_library').update(input).eq('id', id).select().single();
    if (error) throw error;
    return data as FoodLibraryItem;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('food_library').delete().eq('id', id);
    if (error) throw error;
  },
};

export const foodLogsRepo = {
  async listByDate(userId: string, logDate: string): Promise<FoodLog[]> {
    const { data, error } = await supabase
      .from('food_logs')
      .select('id, user_id, plan_id, food_id, food_name_snapshot, serving_unit_snapshot, log_date, meal_type, quantity, calories_kcal, protein_g, carbs_g, fat_g, salt_g, fluid_ml')
      .eq('user_id', userId)
      .eq('log_date', logDate)
      .order('created_at', { ascending: true })
      .limit(100);
    if (error) throw error;
    return (data ?? []) as FoodLog[];
  },
  async addEntry(params: {
    user_id: string;
    plan_id?: string | null;
    food_id: string | null;
    food_name_snapshot: string;
    serving_unit_snapshot: FoodLog['serving_unit_snapshot'];
    log_date: string;
    meal_type: MealType;
    quantity: number;
    calories_kcal?: number;
    protein_g?: number;
    carbs_g?: number;
    fat_g?: number;
    salt_g?: number;
    fluid_ml?: number;
  }): Promise<FoodLog> {
    const { data, error } = await supabase.from('food_logs').insert(params).select().single();
    if (error) throw error;
    return data as FoodLog;
  },
  async updateQuantity(id: string, quantity: number): Promise<FoodLog> {
    const { data, error } = await supabase.from('food_logs').update({ quantity }).eq('id', id).select().single();
    if (error) throw error;
    return data as FoodLog;
  },
  async updateEntry(id: string, patch: { quantity?: number; meal_type?: MealType }): Promise<FoodLog> {
    const { data, error } = await supabase.from('food_logs').update(patch).eq('id', id).select().single();
    if (error) throw error;
    return data as FoodLog;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('food_logs').delete().eq('id', id);
    if (error) throw error;
  },
  async getDailyTotals(userId: string, fromDate?: string, toDate?: string): Promise<DietDailyTotals[]> {
    let query = supabase.from('v_diet_daily_totals').select('*').eq('user_id', userId).order('log_date', { ascending: false });
    if (fromDate) query = query.gte('log_date', fromDate);
    if (toDate) query = query.lte('log_date', toDate);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as DietDailyTotals[];
  },
  async getWeeklyTotals(userId: string, limit = 12): Promise<DietWeeklyTotals[]> {
    const { data, error } = await supabase.from('v_diet_weekly_totals').select('*').eq('user_id', userId).order('week_start', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as DietWeeklyTotals[];
  },
  async getMonthlyTotals(userId: string, limit = 12): Promise<DietMonthlyTotals[]> {
    const { data, error } = await supabase.from('v_diet_monthly_totals').select('*').eq('user_id', userId).order('month_start', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as DietMonthlyTotals[];
  },
};

export const workoutVideosRepo = {
  async list(filters?: {
    category?: WorkoutCategory;
    intensity?: WorkoutIntensity;
    maxSuitableWeek?: number;
    maxDurationSecs?: number;
    minDurationSecs?: number;
    includeUnpublished?: boolean;
  }): Promise<WorkoutVideo[]> {
    let query = supabase
      .from('workout_videos')
      .select('id, title, description, category, intensity, duration_secs, suitable_from_week, source_type, video_url, thumbnail_url, is_published')
      .eq('source_type', 'youtube')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!filters?.includeUnpublished) query = query.eq('is_published', true);
    if (filters?.category) query = query.eq('category', filters.category);
    if (filters?.intensity) query = query.eq('intensity', filters.intensity);
    if (filters?.maxSuitableWeek !== undefined) query = query.lte('suitable_from_week', filters.maxSuitableWeek);
    if (filters?.maxDurationSecs !== undefined) query = query.lte('duration_secs', filters.maxDurationSecs);
    if (filters?.minDurationSecs !== undefined) query = query.gte('duration_secs', filters.minDurationSecs);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as WorkoutVideo[];
  },
  async create(input: WorkoutVideoInput): Promise<WorkoutVideo> {
    const youtubeId = extractYouTubeVideoId(input.video_url);
    if (!youtubeId) throw new Error('Please enter a valid YouTube URL or 11-character video ID.');
    const { data, error } = await supabase
      .from('workout_videos')
      .insert({
        title: input.title.trim(),
        description: input.description?.trim() || null,
        category: input.category,
        intensity: input.intensity,
        duration_secs: input.duration_secs,
        suitable_from_week: input.suitable_from_week,
        source_type: 'youtube',
        video_url: `https://www.youtube.com/watch?v=${youtubeId}`,
        thumbnail_url: input.thumbnail_url || `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
        is_published: input.is_published ?? true,
      })
      .select()
      .single();
    if (error) throw error;
    return data as WorkoutVideo;
  },
  async update(id: string, input: Partial<WorkoutVideoInput>): Promise<WorkoutVideo> {
    const payload: Record<string, unknown> = { ...input, source_type: 'youtube' };
    if (input.video_url !== undefined) {
      const youtubeId = extractYouTubeVideoId(input.video_url);
      if (!youtubeId) throw new Error('Please enter a valid YouTube URL or 11-character video ID.');
      payload.video_url = `https://www.youtube.com/watch?v=${youtubeId}`;
      if (!input.thumbnail_url) payload.thumbnail_url = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
    }
    const { data, error } = await supabase.from('workout_videos').update(payload).eq('id', id).select().single();
    if (error) throw error;
    return data as WorkoutVideo;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('workout_videos').delete().eq('id', id);
    if (error) throw error;
  },
};

export const workoutLogsRepo = {
  async listByDate(userId: string, logDate: string): Promise<WorkoutLogV2[]> {
    const { data, error } = await supabase
      .from('workout_logs')
      .select('id, user_id, video_id, video_title_snapshot, category_snapshot, intensity_snapshot, duration_secs, status, log_date, completed_at')
      .eq('user_id', userId)
      .eq('log_date', logDate)
      .order('completed_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as WorkoutLogV2[];
  },
  async logCompletion(params: {
    user_id: string;
    video_id: string;
    video_title_snapshot: string;
    duration_secs: number;
    status?: 'done' | 'skipped';
    log_date?: string;
  }): Promise<WorkoutLogV2> {
    const { data, error } = await supabase
      .from('workout_logs')
      .insert({
        user_id: params.user_id,
        video_id: params.video_id,
        video_title_snapshot: params.video_title_snapshot,
        duration_secs: params.duration_secs,
        status: params.status ?? 'done',
        log_date: params.log_date ?? new Date().toISOString().slice(0, 10),
      })
      .select('id, user_id, video_id, video_title_snapshot, category_snapshot, intensity_snapshot, duration_secs, status, log_date, completed_at')
      .single();
    if (error) throw error;
    return data as WorkoutLogV2;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('workout_logs').delete().eq('id', id);
    if (error) throw error;
  },
  async getDailyTotals(userId: string, limit = 30): Promise<WorkoutDailyTotals[]> {
    const { data, error } = await supabase.from('v_workout_daily_totals').select('*').eq('user_id', userId).order('log_date', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as WorkoutDailyTotals[];
  },
  async getWeeklyTotals(userId: string, limit = 12): Promise<WorkoutWeeklyTotals[]> {
    const { data, error } = await supabase.from('v_workout_weekly_totals').select('*').eq('user_id', userId).order('week_start', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as WorkoutWeeklyTotals[];
  },
  async getMonthlyTotals(userId: string, limit = 12): Promise<WorkoutMonthlyTotals[]> {
    const { data, error } = await supabase.from('v_workout_monthly_totals').select('*').eq('user_id', userId).order('month_start', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as WorkoutMonthlyTotals[];
  },
};

export const assignedWorkoutsRepo = {
  async listForPatient(patientId: string): Promise<AssignedWorkout[]> {
    const { data, error } = await supabase
      .from('assigned_workouts')
      .select('id, patient_id, video_id, video_title_snapshot, category_snapshot, intensity_snapshot, duration_secs, video_url_snapshot, created_at')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as AssignedWorkout[];
  },
  async add(params: {
    patient_id: string;
    video_id: string;
    video_title_snapshot: string;
    category_snapshot?: WorkoutCategory | null;
    intensity_snapshot?: WorkoutIntensity | null;
    duration_secs: number;
    video_url_snapshot: string;
    assigned_by?: string | null;
  }): Promise<AssignedWorkout> {
    const { data, error } = await supabase
      .from('assigned_workouts')
      .insert(params)
      .select('id, patient_id, video_id, video_title_snapshot, category_snapshot, intensity_snapshot, duration_secs, video_url_snapshot, created_at')
      .single();
    if (error) throw error;
    return data as AssignedWorkout;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('assigned_workouts').delete().eq('id', id);
    if (error) throw error;
  },
};

export const dailyTargetsRepo = {
  async getGlobalDefault(): Promise<DailyTarget | null> {
    const { data, error } = await supabase.from('daily_targets').select('*').is('user_id', null).maybeSingle();
    if (error) throw error;
    return (data as DailyTarget) ?? null;
  },
  async getForUser(userId: string): Promise<DailyTarget | null> {
    if (!userId) return this.getGlobalDefault();
    const { data: userTarget } = await supabase.from('daily_targets').select('*').eq('user_id', userId).maybeSingle();
    if (userTarget) return userTarget as DailyTarget;
    return this.getGlobalDefault();
  },
  async upsertGlobalDefault(
    values: Pick<DailyTarget, 'calories_kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'salt_g' | 'fluid_ml'>
  ): Promise<DailyTarget> {
    const { data: existing } = await supabase.from('daily_targets').select('id').is('user_id', null).maybeSingle();
    if (existing?.id) {
      const { data, error } = await supabase.from('daily_targets').update(values).eq('id', existing.id).select().single();
      if (error) throw error;
      return data as DailyTarget;
    }
    const { data, error } = await supabase.from('daily_targets').insert({ ...values, user_id: null }).select().single();
    if (error) throw error;
    return data as DailyTarget;
  },
  async upsertForUser(
    userId: string,
    values: Pick<DailyTarget, 'calories_kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'salt_g' | 'fluid_ml'>
  ): Promise<DailyTarget> {
    const { data: existing } = await supabase.from('daily_targets').select('id').eq('user_id', userId).maybeSingle();
    if (existing?.id) {
      const { data, error } = await supabase.from('daily_targets').update(values).eq('id', existing.id).select().single();
      if (error) throw error;
      return data as DailyTarget;
    }
    const { data, error } = await supabase.from('daily_targets').insert({ ...values, user_id: userId }).select().single();
    if (error) throw error;
    return data as DailyTarget;
  },
};

export const meldRepo = {
  async listForUser(userId: string): Promise<MeldRecord[]> {
    const { data, error } = await supabase.from('meld_records').select('*').eq('user_id', userId).order('recorded_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as MeldRecord[];
  },
  async record(params: { user_id: string; inr: number; bilirubin: number; creatinine: number; sodium: number }): Promise<MeldRecord> {
    const { data, error } = await supabase.from('meld_records').insert({ ...params, meld_score: 6 }).select().single();
    if (error) throw error;
    return data as MeldRecord;
  },
};

export const supportRepo = {
  async listThreads(options?: { onlyHelpRequests?: boolean; status?: HelpRequestStatus }): Promise<SupportThread[]> {
    let query = supabase
      .from('support_threads')
      .select('id, user_id, subject, is_help_request, status, unread_for_staff, unread_for_user, last_message_preview, last_message_at')
      .order('last_message_at', { ascending: false })
      .limit(50);
    if (options?.onlyHelpRequests) query = query.eq('is_help_request', true);
    if (options?.status) query = query.eq('status', options.status);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as SupportThread[];
  },
  async listMessages(threadId: string): Promise<SupportMessage[]> {
    const { data, error } = await supabase
      .from('support_messages')
      .select('id, thread_id, sender_id, sender_name, sender_role, body, is_from_staff, created_at')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: true })
      .limit(100);
    if (error) throw error;
    return (data ?? []) as SupportMessage[];
  },
  async sendMessage(params: {
    thread_id: string;
    sender_id: string;
    sender_name?: string | null;
    sender_role?: string | null;
    body: string;
    is_from_staff: boolean;
  }): Promise<SupportMessage> {
    const { data, error } = await supabase.from('support_messages').insert(params).select().single();
    if (error) throw error;
    return data as SupportMessage;
  },
  async setHelpRequestStatus(threadId: string, status: HelpRequestStatus, staffId: string): Promise<void> {
    const { error } = await supabase
      .from('support_threads')
      .update({
        status,
        resolved_by: status === 'resolved' ? staffId : null,
        resolved_at: status === 'resolved' ? new Date().toISOString() : null,
      })
      .eq('id', threadId);
    if (error) throw error;
  },
};

export const overviewRepo = {
  async listUsers(role?: 'donor' | 'recipient', search?: string): Promise<UserOverview[]> {
    let query = supabase.from('v_user_overview').select('*').order('full_name', { ascending: true }).limit(200);
    if (role) query = query.eq('role', role);
    if (search?.trim()) query = query.ilike('full_name', `%${search.trim()}%`);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as UserOverview[];
  },
};

export const notificationRepo = {
  async listUnreadCount(userId: string): Promise<number> {
    const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false);
    if (error) throw error;
    return count ?? 0;
  },
  async list(userId: string): Promise<AppNotification[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, user_id, title, body, type, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as AppNotification[];
  },
  async markRead(id: string): Promise<void> {
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    if (error) throw error;
  },
  async markAllRead(userId: string): Promise<void> {
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
    if (error) throw error;
  },
  async create(params: { user_id: string; title: string; body: string; type?: string }): Promise<AppNotification> {
    const { data, error } = await supabase.from('notifications').insert({ ...params, type: params.type ?? 'general' }).select().single();
    if (error) throw error;
    return data as AppNotification;
  },
};

export const auditRepo = {
  async list(limit = 50): Promise<AuditLog[]> {
    const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as AuditLog[];
  },
  async log(entry: Omit<AuditLog, 'id' | 'created_at'>): Promise<void> {
    const { error } = await supabase.from('audit_logs').insert(entry);
    if (error) throw error;
  },
};

export const assignmentsRepo = {
  async listStaff(role: 'doctor' | 'nutritionist', orgId?: string | null) {
    let query = supabase
      .from('profiles')
      .select('id, full_name, email, role, organization_id')
      .eq('role', role)
      .order('full_name', { ascending: true });
    if (orgId) query = query.eq('organization_id', orgId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as { id: string; full_name: string; email: string; role: string; organization_id: string | null }[];
  },
  async listForPatient(patientId: string) {
    const { data, error } = await supabase
      .from('patient_assignments')
      .select('id, staff_id, organization_id, patient_id')
      .eq('patient_id', patientId);
    if (error) throw error;
    return (data ?? []) as { id: string; staff_id: string; organization_id: string; patient_id: string }[];
  },
  async replaceForPatient(params: {
    patientId: string;
    organizationId: string;
    staffIds: string[];
    assignedBy?: string | null;
  }) {
    const { error: delError } = await supabase
      .from('patient_assignments')
      .delete()
      .eq('patient_id', params.patientId);
    if (delError) throw delError;

    const uniqueStaff = Array.from(new Set(params.staffIds.filter(Boolean)));
    if (uniqueStaff.length === 0) return;

    const rows = uniqueStaff.map((staffId) => ({
      organization_id: params.organizationId,
      patient_id: params.patientId,
      staff_id: staffId,
      assigned_by: params.assignedBy ?? null,
    }));

    const { error: insError } = await supabase.from('patient_assignments').insert(rows);
    if (insError) throw insError;
  },
};

export const dietPlansRepo = {
  async getActiveForPatient(patientId: string): Promise<DietPlanV2 | null> {
    const { data, error } = await supabase
      .from('diet_plans')
      .select('*')
      .eq('patient_id', patientId)
      .eq('status', 'active')
      .order('start_date', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as DietPlanV2) ?? null;
  },
  async listForPatient(patientId: string): Promise<DietPlanV2[]> {
    const { data, error } = await supabase
      .from('diet_plans')
      .select('*')
      .eq('patient_id', patientId)
      .order('start_date', { ascending: false });
    if (error) throw error;
    return (data ?? []) as DietPlanV2[];
  },
  async startNewPlan(params: {
    patient_id: string;
    name: string;
    start_date?: string;
    end_date?: string | null;
    created_by?: string | null;
  }): Promise<DietPlanV2> {
    const today = new Date().toISOString().slice(0, 10);
    await supabase
      .from('diet_plans')
      .update({ status: 'completed', end_date: today })
      .eq('patient_id', params.patient_id)
      .eq('status', 'active');

    const { data, error } = await supabase
      .from('diet_plans')
      .insert({
        patient_id: params.patient_id,
        name: params.name.trim(),
        start_date: params.start_date ?? today,
        end_date: params.end_date ?? null,
        status: 'active',
        created_by: params.created_by ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return data as DietPlanV2;
  },
  async extendPlan(id: string, currentEndDate: string | null, addDays: number): Promise<DietPlanV2> {
    const base = currentEndDate ? new Date(`${currentEndDate}T00:00:00`) : new Date();
    base.setDate(base.getDate() + addDays);
    const nextEnd = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
    const { data, error } = await supabase
      .from('diet_plans')
      .update({ end_date: nextEnd, status: 'active' })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as DietPlanV2;
  },
};

export const mealPlanRepo = {
  async listForPatient(patientId: string): Promise<MealPlanItem[]> {
    const { data, error } = await supabase
      .from('meal_plan_items')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as MealPlanItem[];
  },
  async addItem(params: {
    patient_id: string;
    plan_id?: string | null;
    meal_type: MealType;
    food_id: string;
    food_name_snapshot: string;
    serving_unit_snapshot: MealPlanItem['serving_unit_snapshot'];
    quantity: number;
    notes?: string | null;
    assigned_by?: string | null;
  }): Promise<MealPlanItem> {
    const { data, error } = await supabase
      .from('meal_plan_items')
      .insert(params)
      .select()
      .single();
    if (error) throw error;
    return data as MealPlanItem;
  },
  async removeItem(id: string): Promise<void> {
    const { error } = await supabase.from('meal_plan_items').delete().eq('id', id);
    if (error) throw error;
  },
};

export const dietPlanTemplatesRepo = {
  async list(): Promise<DietPlanTemplate[]> {
    const { data, error } = await supabase
      .from('diet_plan_templates')
      .select('id, name, description, duration_days, items, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as DietPlanTemplate[];
  },
  async create(params: {
    name: string;
    description?: string | null;
    duration_days?: number | null;
    items: DietPlanTemplateItem[];
    created_by?: string | null;
  }): Promise<DietPlanTemplate> {
    const { data, error } = await supabase
      .from('diet_plan_templates')
      .insert({
        name: params.name.trim(),
        description: params.description?.trim() || null,
        duration_days: params.duration_days ?? null,
        items: params.items,
        created_by: params.created_by ?? null,
      })
      .select('id, name, description, duration_days, items, created_at')
      .single();
    if (error) throw error;
    return data as DietPlanTemplate;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('diet_plan_templates').delete().eq('id', id);
    if (error) throw error;
  },
  async applyToPatient(params: {
    template: DietPlanTemplate;
    patientId: string;
    assignedBy?: string | null;
  }): Promise<{ plan: DietPlanV2; items: MealPlanItem[] }> {
    const today = new Date();
    const startIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    let endIso: string | null = null;
    if (params.template.duration_days && params.template.duration_days > 0) {
      const end = new Date(today);
      end.setDate(end.getDate() + params.template.duration_days - 1);
      endIso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    }
    const plan = await dietPlansRepo.startNewPlan({
      patient_id: params.patientId,
      name: params.template.name,
      start_date: startIso,
      end_date: endIso,
      created_by: params.assignedBy ?? null,
    });
    const rows = params.template.items.map((item) => ({
      patient_id: params.patientId,
      plan_id: plan.id,
      meal_type: item.meal_type,
      food_id: item.food_id,
      food_name_snapshot: item.food_name_snapshot,
      serving_unit_snapshot: item.serving_unit_snapshot,
      quantity: item.quantity,
      assigned_by: params.assignedBy ?? null,
    }));
    const inserted: MealPlanItem[] = [];
    if (rows.length > 0) {
      const { data, error } = await supabase.from('meal_plan_items').insert(rows).select();
      if (error) throw error;
      inserted.push(...((data ?? []) as MealPlanItem[]));
    }
    return { plan, items: inserted };
  },
};
