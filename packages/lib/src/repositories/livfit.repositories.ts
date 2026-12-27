import { supabase } from '../supabase/client';
import type {
  AssignedWorkout,
  AuditLog,
  BlogPostRecord,
  DailyCheckin,
  DailyTarget,
  DietDailyTotals,
  DietMonthlyTotals,
  DietPlanTemplate,
  DietPlanTemplateItem,
  DietPlanRecord,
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
  WorkoutLogRecord,
  WorkoutPlanTemplate,
  WorkoutPlanTemplateItem,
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
  async listByDate(userId: string, logDate: string): Promise<WorkoutLogRecord[]> {
    const { data, error } = await supabase
      .from('workout_logs')
      .select('id, user_id, video_id, video_title_snapshot, category_snapshot, intensity_snapshot, duration_secs, status, log_date, completed_at')
      .eq('user_id', userId)
      .eq('log_date', logDate)
      .order('completed_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as WorkoutLogRecord[];
  },
  async logCompletion(params: {
    user_id: string;
    video_id: string;
    video_title_snapshot: string;
    duration_secs: number;
    status?: 'done' | 'skipped';
    log_date?: string;
  }): Promise<WorkoutLogRecord> {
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
    return data as WorkoutLogRecord;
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

const ASSIGNED_WORKOUT_COLS =
  'id, patient_id, video_id, video_title_snapshot, description, instructions, sets_reps, category_snapshot, intensity_snapshot, duration_secs, video_url_snapshot, assigned_by, created_at';

export const assignedWorkoutsRepo = {
  async listForPatient(patientId: string): Promise<AssignedWorkout[]> {
    const { data, error } = await supabase
      .from('assigned_workouts')
      .select(ASSIGNED_WORKOUT_COLS)
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as AssignedWorkout[];
  },
  async add(params: {
    patient_id: string;
    video_id?: string | null;
    video_title_snapshot: string;
    description?: string | null;
    instructions?: string | null;
    sets_reps?: string | null;
    category_snapshot?: WorkoutCategory | null;
    intensity_snapshot?: WorkoutIntensity | null;
    duration_secs: number;
    video_url_snapshot?: string | null;
    assigned_by?: string | null;
  }): Promise<AssignedWorkout> {
    const { data, error } = await supabase
      .from('assigned_workouts')
      .insert(params)
      .select(ASSIGNED_WORKOUT_COLS)
      .single();
    if (error) throw error;
    return data as AssignedWorkout;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('assigned_workouts').delete().eq('id', id);
    if (error) throw error;
  },
};

export const workoutPlanTemplatesRepo = {
  async list(): Promise<WorkoutPlanTemplate[]> {
    const { data, error } = await supabase
      .from('workout_plan_templates')
      .select('id, name, description, suitable_from_week, items, created_by, created_at, updated_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as WorkoutPlanTemplate[];
  },
  async create(params: {
    name: string;
    description?: string | null;
    suitable_from_week?: number;
    items: WorkoutPlanTemplateItem[];
    created_by?: string | null;
  }): Promise<WorkoutPlanTemplate> {
    const { data, error } = await supabase
      .from('workout_plan_templates')
      .insert({
        name: params.name.trim(),
        description: params.description?.trim() || null,
        suitable_from_week: params.suitable_from_week ?? 0,
        items: params.items,
        created_by: params.created_by ?? null,
      })
      .select('id, name, description, suitable_from_week, items, created_by, created_at, updated_at')
      .single();
    if (error) throw error;
    return data as WorkoutPlanTemplate;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('workout_plan_templates').delete().eq('id', id);
    if (error) throw error;
  },
  async applyToPatient(params: {
    template: WorkoutPlanTemplate;
    patientId: string;
    assignedBy?: string | null;
  }): Promise<AssignedWorkout[]> {
    const rows = params.template.items.map((item) => ({
      patient_id: params.patientId,
      video_id: item.video_id ?? null,
      video_title_snapshot: item.title,
      description: item.description?.trim() || null,
      instructions: item.instructions?.trim() || null,
      sets_reps: item.sets_reps?.trim() || null,
      category_snapshot: item.category ?? null,
      intensity_snapshot: item.intensity ?? null,
      duration_secs: Math.max(0, item.duration_secs ?? 0),
      video_url_snapshot: item.video_url?.trim() || null,
      assigned_by: params.assignedBy ?? null,
    }));
    if (rows.length === 0) return [];
    const { data, error } = await supabase
      .from('assigned_workouts')
      .insert(rows)
      .select(ASSIGNED_WORKOUT_COLS);
    if (error) throw error;
    return (data ?? []) as AssignedWorkout[];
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
    const { data, error } = await supabase.from('meld_records').select('*').eq('user_id', userId).order('recorded_at', { ascending: false }).limit(50);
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
  async getActiveForPatient(patientId: string): Promise<DietPlanRecord | null> {
    const { data, error } = await supabase
      .from('diet_plans')
      .select('*')
      .eq('patient_id', patientId)
      .eq('status', 'active')
      .order('start_date', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as DietPlanRecord) ?? null;
  },
  async listForPatient(patientId: string): Promise<DietPlanRecord[]> {
    const { data, error } = await supabase
      .from('diet_plans')
      .select('*')
      .eq('patient_id', patientId)
      .order('start_date', { ascending: false });
    if (error) throw error;
    return (data ?? []) as DietPlanRecord[];
  },
  async startNewPlan(params: {
    patient_id: string;
    name: string;
    start_date?: string;
    end_date?: string | null;
    created_by?: string | null;
  }): Promise<DietPlanRecord> {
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
    return data as DietPlanRecord;
  },
  async extendPlan(id: string, currentEndDate: string | null, addDays: number): Promise<DietPlanRecord> {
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
    return data as DietPlanRecord;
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
  }): Promise<{ plan: DietPlanRecord; items: MealPlanItem[] }> {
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

export const checkinsRepo = {
  async getByDate(userId: string, dateIso: string): Promise<DailyCheckin | null> {
    const { data, error } = await supabase
      .from('daily_checkins')
      .select('id, user_id, checkin_date, weight_kg, temperature_c, symptoms, notes, has_red_flag, created_at, updated_at')
      .eq('user_id', userId)
      .eq('checkin_date', dateIso)
      .maybeSingle();
    if (error) throw error;
    return (data as DailyCheckin | null) ?? null;
  },
  async upsert(params: {
    user_id: string;
    checkin_date: string;
    weight_kg?: number | null;
    temperature_c?: number | null;
    symptoms: string[];
    notes?: string | null;
    has_red_flag: boolean;
  }): Promise<DailyCheckin> {
    const { data, error } = await supabase
      .from('daily_checkins')
      .upsert(
        {
          user_id: params.user_id,
          checkin_date: params.checkin_date,
          weight_kg: params.weight_kg ?? null,
          temperature_c: params.temperature_c ?? null,
          symptoms: params.symptoms,
          notes: params.notes?.trim() || null,
          has_red_flag: params.has_red_flag,
        },
        { onConflict: 'user_id,checkin_date' }
      )
      .select('id, user_id, checkin_date, weight_kg, temperature_c, symptoms, notes, has_red_flag, created_at, updated_at')
      .single();
    if (error) throw error;
    return data as DailyCheckin;
  },
  async listRecentRedFlags(days = 7): Promise<DailyCheckin[]> {
    const since = new Date();
    since.setDate(since.getDate() - Math.max(1, days - 1));
    const sinceIso = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
    const { data, error } = await supabase
      .from('daily_checkins')
      .select('id, user_id, checkin_date, weight_kg, temperature_c, symptoms, notes, has_red_flag, created_at, updated_at')
      .eq('has_red_flag', true)
      .gte('checkin_date', sinceIso)
      .order('checkin_date', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as DailyCheckin[];
  },
};

const BLOG_POST_COLS =
  'id, slug, title, description, category, author, body_md, reading_minutes, is_published, published_at, created_by, created_at, updated_at';

export const blogPostsRepo = {
  async listPublished(): Promise<BlogPostRecord[]> {
    const { data, error } = await supabase
      .from('blog_posts')
      .select(BLOG_POST_COLS)
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as BlogPostRecord[];
  },
  async getPublishedBySlug(slug: string): Promise<BlogPostRecord | null> {
    const { data, error } = await supabase
      .from('blog_posts')
      .select(BLOG_POST_COLS)
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (error) throw error;
    return (data as BlogPostRecord | null) ?? null;
  },
  async listAll(): Promise<BlogPostRecord[]> {
    const { data, error } = await supabase
      .from('blog_posts')
      .select(BLOG_POST_COLS)
      .order('updated_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []) as BlogPostRecord[];
  },
  async create(params: {
    slug: string;
    title: string;
    description: string;
    category: string;
    author: string;
    body_md: string;
    reading_minutes: number;
    is_published: boolean;
    created_by?: string | null;
  }): Promise<BlogPostRecord> {
    const { data, error } = await supabase
      .from('blog_posts')
      .insert({
        ...params,
        published_at: params.is_published ? new Date().toISOString() : null,
      })
      .select(BLOG_POST_COLS)
      .single();
    if (error) throw error;
    return data as BlogPostRecord;
  },
  async update(
    id: string,
    patch: Partial<{
      slug: string;
      title: string;
      description: string;
      category: string;
      author: string;
      body_md: string;
      reading_minutes: number;
      is_published: boolean;
      published_at: string | null;
    }>
  ): Promise<BlogPostRecord> {
    const { data, error } = await supabase
      .from('blog_posts')
      .update(patch)
      .eq('id', id)
      .select(BLOG_POST_COLS)
      .single();
    if (error) throw error;
    return data as BlogPostRecord;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('blog_posts').delete().eq('id', id);
    if (error) throw error;
  },
};
