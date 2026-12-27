'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Textarea,
  YoutubePlayer,
} from '@livfit/ui';
import {
  extractYouTubeVideoId,
  formatDuration,
  isSupabaseConfigured,
  parseDurationToSeconds,
  WORKOUT_CATEGORY_OPTIONS,
  WORKOUT_INTENSITY_OPTIONS,
  workoutPlanTemplatesRepo,
  workoutVideosRepo,
  type WorkoutCategory,
  type WorkoutIntensity,
  type WorkoutPlanTemplate,
  type WorkoutPlanTemplateItem,
  type WorkoutVideo,
} from '@livfit/lib';
import { Clock, Pencil, Plus, Search, Trash2, Video, X } from 'lucide-react';

interface VideoFormState {
  title: string;
  description: string;
  category: WorkoutCategory;
  intensity: WorkoutIntensity;
  duration: string;
  suitable_from_week: number;
  video_url: string;
}

const EMPTY_FORM: VideoFormState = {
  title: '',
  description: '',
  category: 'upper_body',
  intensity: 'easy',
  duration: '10:00',
  suitable_from_week: 1,
  video_url: '',
};

const DEMO_VIDEOS: WorkoutVideo[] = [
  {
    id: 'demo-v1',
    title: 'Gentle Morning Stretch',
    description: 'Low-impact mobility sequence suitable for early post-op recovery.',
    category: 'mobility',
    intensity: 'easy',
    duration_secs: 480,
    suitable_from_week: 1,
    source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=EngW7tLk6R8',
    thumbnail_url: null,
    is_published: true,
    created_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'demo-v2',
    title: 'Guided Dumbbell Curls',
    description: 'Light upper-body strength with controlled breathing.',
    category: 'upper_body',
    intensity: 'medium',
    duration_secs: 645,
    suitable_from_week: 4,
    source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=9bZkp7q19f0',
    thumbnail_url: null,
    is_published: true,
    created_by: null,
    created_at: '',
    updated_at: '',
  },
];

const INTENSITY_STYLES: Record<WorkoutIntensity, string> = {
  easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  hard: 'bg-rose-50 text-rose-700 border-rose-200',
};

const REFERENCE_GUIDE = [
  { week: '0+', category: 'breathing' as WorkoutCategory, intensity: 'easy' as WorkoutIntensity, duration: '5:00', title: '5 Minute Deep Breathing Exercise — City of Hope' },
  { week: '0+', category: 'breathing' as WorkoutCategory, intensity: 'easy' as WorkoutIntensity, duration: '5:00', title: '5 Minute Diaphragmatic Breathing — Gert Leroy' },
  { week: '2+', category: 'mobility' as WorkoutCategory, intensity: 'easy' as WorkoutIntensity, duration: '10:00', title: '10-Minute Chair Stretch Routine — Bob & Brad' },
  { week: '2+', category: 'mobility' as WorkoutCategory, intensity: 'easy' as WorkoutIntensity, duration: '10:00', title: 'Chair Stretch Workout for Recovery & Mobility — Caroline Jordan' },
  { week: '4+', category: 'cardio' as WorkoutCategory, intensity: 'easy' as WorkoutIntensity, duration: '15:00', title: '15-Minute Gentle Low-Impact Indoor Walk — Improved Health' },
  { week: '6+', category: 'cardio' as WorkoutCategory, intensity: 'medium' as WorkoutIntensity, duration: '15:00', title: '15-Minute Indoor Walking Workout — Walk at Home' },
];

export default function WorkoutVideosPage() {
  const [videos, setVideos] = useState<WorkoutVideo[]>(isSupabaseConfigured ? [] : DEMO_VIDEOS);
  const [templates, setTemplates] = useState<WorkoutPlanTemplate[]>([]);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplWeek, setTplWeek] = useState(0);
  const [tplDraftItems, setTplDraftItems] = useState<WorkoutPlanTemplateItem[]>([]);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftInstructions, setDraftInstructions] = useState('');
  const [draftSetsReps, setDraftSetsReps] = useState('');
  const [draftCategory, setDraftCategory] = useState<WorkoutCategory>('mobility');
  const [draftIntensity, setDraftIntensity] = useState<WorkoutIntensity>('easy');
  const [draftDuration, setDraftDuration] = useState('10:00');
  const [draftVideoUrl, setDraftVideoUrl] = useState('');
  const [tplMsg, setTplMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | WorkoutCategory>('all');
  const [intensityFilter, setIntensityFilter] = useState<'all' | WorkoutIntensity>('all');
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VideoFormState>(EMPTY_FORM);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const [data, tpls] = await Promise.all([
          workoutVideosRepo.list({ includeUnpublished: true }),
          workoutPlanTemplatesRepo.list().catch(() => []),
        ]);
        if (active) {
          setVideos(data);
          setTemplates(tpls);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load workout videos.');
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
    return videos.filter((video) => {
      if (categoryFilter !== 'all' && video.category !== categoryFilter) return false;
      if (intensityFilter !== 'all' && video.intensity !== intensityFilter) return false;
      if (q && !video.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [videos, search, categoryFilter, intensityFilter]);

  const previewYouTubeId = extractYouTubeVideoId(form.video_url);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (video: WorkoutVideo) => {
    setEditingId(video.id);
    setForm({
      title: video.title,
      description: video.description ?? '',
      category: video.category,
      intensity: video.intensity,
      duration: formatDuration(video.duration_secs),
      suitable_from_week: video.suitable_from_week,
      video_url: video.video_url,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Video title is required.');
      return;
    }

    const ytId = extractYouTubeVideoId(form.video_url);
    if (!ytId) {
      setError('Enter a valid YouTube Unlisted URL or 11-character video ID.');
      return;
    }

    const durationSecs = parseDurationToSeconds(form.duration);
    if (!durationSecs || durationSecs <= 0) {
      setError('Enter a valid duration in mm:ss format (e.g. 10:30).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const input = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category,
        intensity: form.intensity,
        duration_secs: durationSecs,
        suitable_from_week: Math.max(0, Math.floor(form.suitable_from_week)),
        video_url: `https://www.youtube.com/watch?v=${ytId}`,
        is_published: true,
      };

      if (!isSupabaseConfigured) {
        if (editingId) {
          setVideos((prev) =>
            prev.map((v) => (v.id === editingId ? { ...v, ...input } : v))
          );
        } else {
          setVideos((prev) => [
            {
              id: `demo-v-${Date.now()}`,
              ...input,
              source_type: 'youtube',
              thumbnail_url: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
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
        const updated = await workoutVideosRepo.update(editingId, input);
        setVideos((prev) => prev.map((v) => (v.id === editingId ? updated : v)));
      } else {
        const created = await workoutVideosRepo.create(input);
        setVideos((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save video.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (video: WorkoutVideo) => {
    if (!window.confirm(`Remove "${video.title}" from the workout library?`)) return;
    try {
      if (isSupabaseConfigured) {
        await workoutVideosRepo.remove(video.id);
      }
      setVideos((prev) => prev.filter((v) => v.id !== video.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove video.');
    }
  };

  const categoryLabel = (value: WorkoutCategory) =>
    WORKOUT_CATEGORY_OPTIONS.find((opt) => opt.value === value)?.label ?? value;

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Workout Videos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage YouTube Unlisted workouts only. Tags and post-op week control mobile app filters.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2 self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Add YouTube video
        </Button>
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search videos..."
            className="pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | WorkoutCategory)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All categories</option>
          {WORKOUT_CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          value={intensityFilter}
          onChange={(e) => setIntensityFilter(e.target.value as 'all' | WorkoutIntensity)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All intensities</option>
          {WORKOUT_INTENSITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading videos...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
            <Video className="h-8 w-8 opacity-40" />
            <p className="font-medium text-foreground">No workout videos match your filters</p>
            <p className="text-xs">Add a YouTube Unlisted link or adjust your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((video) => {
            const ytId = extractYouTubeVideoId(video.video_url) ?? '';
            return (
              <Card key={video.id} className="overflow-hidden border-border/60 shadow-sm">
                <YoutubePlayer
                  videoId={ytId}
                  title={video.title}
                  className="rounded-none"
                />
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-foreground">{video.title}</h3>
                      <p className="text-xs text-muted-foreground">{categoryLabel(video.category)}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(video)}
                        aria-label={`Edit ${video.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDelete(video)}
                        aria-label={`Delete ${video.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={INTENSITY_STYLES[video.intensity]}>
                      {video.intensity}
                    </Badge>
                    <Badge variant="secondary" className="gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(video.duration_secs)}
                    </Badge>
                    <Badge variant="outline">Week {video.suitable_from_week}+</Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="border-border/60 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Reusable workout plan templates
            </h2>
            <p className="text-xs text-muted-foreground">
              Build a plan with multiple items (title, short description, full instructions, sets/reps, optional YouTube link) to apply to patients in 1 click.
            </p>
          </div>
          <Badge variant="secondary">{templates.length} saved</Badge>
        </div>
        <CardContent className="space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_120px]">
            <Input
              placeholder="Template name (e.g. Week 2–4 Mobility)"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
            />
            <Input
              placeholder="Short description (optional)"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
            />
            <Input
              type="number"
              min={0}
              placeholder="Week +"
              value={tplWeek}
              onChange={(e) => setTplWeek(Number(e.target.value || 0))}
            />
          </div>

          <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Add plan item
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                placeholder="Item title (e.g. Deep Breathing)"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
              />
              <Input
                placeholder="Sets / reps (e.g. 2 × 10)"
                value={draftSetsReps}
                onChange={(e) => setDraftSetsReps(e.target.value)}
              />
              <Input
                placeholder="Duration (e.g. 5:00)"
                value={draftDuration}
                onChange={(e) => setDraftDuration(e.target.value)}
              />
              <Input
                placeholder="Optional YouTube URL"
                value={draftVideoUrl}
                onChange={(e) => setDraftVideoUrl(e.target.value)}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                placeholder="Short description"
                value={draftDesc}
                onChange={(e) => setDraftDesc(e.target.value)}
              />
              <div className="flex gap-2">
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as WorkoutCategory)}
                  className="h-10 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                >
                  {WORKOUT_CATEGORY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <select
                  value={draftIntensity}
                  onChange={(e) => setDraftIntensity(e.target.value as WorkoutIntensity)}
                  className="h-10 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                >
                  {WORKOUT_INTENSITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <Textarea
              rows={2}
              placeholder="Full step-by-step instructions & safety notes..."
              value={draftInstructions}
              onChange={(e) => setDraftInstructions(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (!draftTitle.trim()) return;
                  const secs = parseDurationToSeconds(draftDuration) ?? 300;
                  setTplDraftItems((prev) => [
                    ...prev,
                    {
                      title: draftTitle.trim(),
                      description: draftDesc.trim() || null,
                      instructions: draftInstructions.trim() || null,
                      sets_reps: draftSetsReps.trim() || null,
                      category: draftCategory,
                      intensity: draftIntensity,
                      duration_secs: secs,
                      video_url: draftVideoUrl.trim() || null,
                    },
                  ]);
                  setDraftTitle('');
                  setDraftDesc('');
                  setDraftInstructions('');
                  setDraftSetsReps('');
                  setDraftVideoUrl('');
                }}
              >
                <Plus className="mr-1 h-4 w-4" /> Add item ({tplDraftItems.length})
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!tplName.trim() || tplDraftItems.length === 0}
                onClick={async () => {
                  setTplMsg(null);
                  try {
                    if (isSupabaseConfigured) {
                      const created = await workoutPlanTemplatesRepo.create({
                        name: tplName.trim(),
                        description: tplDesc.trim() || null,
                        suitable_from_week: tplWeek,
                        items: tplDraftItems,
                      });
                      setTemplates((prev) => [created, ...prev]);
                    } else {
                      setTemplates((prev) => [
                        {
                          id: `wt-${Date.now()}`,
                          name: tplName.trim(),
                          description: tplDesc.trim() || null,
                          suitable_from_week: tplWeek,
                          items: tplDraftItems,
                          created_by: null,
                          created_at: new Date().toISOString(),
                        },
                        ...prev,
                      ]);
                    }
                    setTplName('');
                    setTplDesc('');
                    setTplWeek(0);
                    setTplDraftItems([]);
                    setTplMsg('Template saved.');
                  } catch (err) {
                    setTplMsg(err instanceof Error ? err.message : 'Unable to save template.');
                  }
                }}
              >
                Save template
              </Button>
            </div>
            {tplDraftItems.length > 0 && (
              <div className="divide-y divide-border/60 rounded-lg border border-border/60 bg-background">
                {tplDraftItems.map((it, idx) => (
                  <div key={`${it.title}-${idx}`} className="flex items-center justify-between px-3 py-2 text-xs">
                    <div>
                      <span className="font-semibold text-foreground">{it.title}</span>
                      {it.sets_reps ? ` · ${it.sets_reps}` : ''}
                      {it.duration_secs ? ` · ${formatDuration(it.duration_secs)}` : ''}
                      {it.video_url ? ' · Video' : ' · Text only'}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive"
                      onClick={() => setTplDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {tplMsg && <p className="text-xs text-muted-foreground">{tplMsg}</p>}

          {templates.length > 0 && (
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {templates.map((tpl) => (
                <div key={tpl.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-foreground">
                      {tpl.name}{' '}
                      <Badge variant="outline" className="ml-1 text-[11px]">
                        Week {tpl.suitable_from_week}+
                      </Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tpl.items.length} item{tpl.items.length === 1 ? '' : 's'}
                      {tpl.description ? ` · ${tpl.description}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    onClick={async () => {
                      if (isSupabaseConfigured) {
                        await workoutPlanTemplatesRepo.remove(tpl.id);
                      }
                      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Recommended recovery video guide
            </h2>
            <p className="text-xs text-muted-foreground">
              Reference routines by post-op recovery week. Search the title on YouTube and paste its direct link via Add YouTube Video.
            </p>
          </div>
          <Badge variant="outline">Reference</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-6 py-3">Week</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Intensity</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-6 py-3">Suggested routine</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {REFERENCE_GUIDE.map((row) => (
                <tr key={row.title} className="hover:bg-muted/30">
                  <td className="px-6 py-3 font-semibold text-foreground">Week {row.week}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{categoryLabel(row.category)}</Badge>
                  </td>
                  <td className="px-4 py-3 capitalize text-muted-foreground">{row.intensity}</td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">{row.duration}</td>
                  <td className="px-6 py-3 text-foreground">{row.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto shadow-xl">
            <form onSubmit={handleSubmit}>
              <div className="flex items-start justify-between border-b border-border px-6 py-4">
                <div>
                  <h2 id="video-modal-title" className="text-lg font-semibold text-foreground">
                    {editingId ? 'Edit YouTube video' : 'Add YouTube video'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Paste a YouTube Unlisted URL or 11-character ID. File uploads are disabled.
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

                <div className="space-y-1.5">
                  <Label htmlFor="video-title">Title</Label>
                  <Input
                    id="video-title"
                    required
                    placeholder="e.g. Guided Dumbbell Curls"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="video-url">YouTube Unlisted URL or ID</Label>
                  <Input
                    id="video-url"
                    required
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={form.video_url}
                    onChange={(e) => setForm((prev) => ({ ...prev, video_url: e.target.value }))}
                  />
                </div>

                {previewYouTubeId && (
                  <div className="overflow-hidden rounded-lg border border-border">
                    <YoutubePlayer videoId={previewYouTubeId} title={form.title || 'Preview'} />
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="video-category">Category</Label>
                    <select
                      id="video-category"
                      value={form.category}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, category: e.target.value as WorkoutCategory }))
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {WORKOUT_CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="video-intensity">Intensity</Label>
                    <select
                      id="video-intensity"
                      value={form.intensity}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, intensity: e.target.value as WorkoutIntensity }))
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      {WORKOUT_INTENSITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="video-duration">Duration (mm:ss)</Label>
                    <Input
                      id="video-duration"
                      required
                      placeholder="10:30"
                      value={form.duration}
                      onChange={(e) => setForm((prev) => ({ ...prev, duration: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="video-week">Suitable from (weeks after surgery)</Label>
                    <Input
                      id="video-week"
                      type="number"
                      min="0"
                      required
                      value={form.suitable_from_week}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          suitable_from_week: Math.max(0, parseInt(e.target.value || '0', 10)),
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="video-desc">Description (optional)</Label>
                  <Textarea
                    id="video-desc"
                    rows={2}
                    placeholder="Short coaching note shown in the mobile player."
                    value={form.description}
                    onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  />
                </div>
              </CardContent>

              <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add video'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
