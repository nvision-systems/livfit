'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, Input, Label, Switch, Textarea } from '@livfit/ui';
import {
  blogPostsRepo,
  formatDisplayDate,
  isSupabaseConfigured,
  supabase,
  type BlogPostRecord,
} from '@livfit/lib';
import { ExternalLink, FileText, Pencil, Plus, Trash2, X } from 'lucide-react';

const slugify = (val: string) =>
  val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

interface FormState {
  title: string;
  slug: string;
  category: string;
  author: string;
  description: string;
  body_md: string;
  reading_minutes: number;
  is_published: boolean;
}

const EMPTY_FORM: FormState = {
  title: '',
  slug: '',
  category: 'Recovery',
  author: 'LIVfit Care Team',
  description: '',
  body_md: '',
  reading_minutes: 4,
  is_published: false,
};

export default function StaffBlogPage() {
  const [posts, setPosts] = useState<BlogPostRecord[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const data = await blogPostsRepo.listAll();
        if (active) setPosts(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load blog posts.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (post: BlogPostRecord) => {
    setEditingId(post.id);
    setForm({
      title: post.title,
      slug: post.slug,
      category: post.category,
      author: post.author,
      description: post.description,
      body_md: post.body_md,
      reading_minutes: post.reading_minutes,
      is_published: post.is_published,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    const slug = slugify(form.slug || title);
    if (!title || !slug) {
      setError('Title and slug are required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (!isSupabaseConfigured) {
        const now = new Date().toISOString();
        if (editingId) {
          setPosts((prev) =>
            prev.map((p) =>
              p.id === editingId
                ? { ...p, ...form, title, slug, published_at: form.is_published ? p.published_at ?? now : null, updated_at: now }
                : p
            )
          );
        } else {
          setPosts((prev) => [
            {
              id: `bp-${Date.now()}`,
              ...form,
              title,
              slug,
              published_at: form.is_published ? now : null,
              created_by: null,
              created_at: now,
              updated_at: now,
            },
            ...prev,
          ]);
        }
        setModalOpen(false);
        return;
      }

      if (editingId) {
        const existing = posts.find((p) => p.id === editingId);
        const updated = await blogPostsRepo.update(editingId, {
          title,
          slug,
          category: form.category.trim() || 'Recovery',
          author: form.author.trim() || 'LIVfit Care Team',
          description: form.description.trim(),
          body_md: form.body_md.trim(),
          reading_minutes: Math.max(1, Number(form.reading_minutes) || 4),
          is_published: form.is_published,
          published_at: form.is_published
            ? existing?.published_at ?? new Date().toISOString()
            : null,
        });
        setPosts((prev) => prev.map((p) => (p.id === editingId ? updated : p)));
      } else {
        const { data: me } = await supabase.auth.getUser();
        const created = await blogPostsRepo.create({
          title,
          slug,
          category: form.category.trim() || 'Recovery',
          author: form.author.trim() || 'LIVfit Care Team',
          description: form.description.trim(),
          body_md: form.body_md.trim(),
          reading_minutes: Math.max(1, Number(form.reading_minutes) || 4),
          is_published: form.is_published,
          created_by: me.user?.id ?? null,
        });
        setPosts((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save blog post.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (isSupabaseConfigured) await blogPostsRepo.remove(id);
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete post.');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Blog &amp; SEO Guides</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish public recovery &amp; nutrition guides shown on the patient website <code className="text-xs">/blog</code> (cached hourly via ISR for low egress).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`${process.env.NEXT_PUBLIC_PATIENT_WEB_URL || 'http://localhost:7000'}/blog`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" className="gap-2">
              <ExternalLink className="h-4 w-4" /> View live blog
            </Button>
          </a>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" /> New article
          </Button>
        </div>
      </div>

      {error && !modalOpen && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card className="border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Articles</h2>
          </div>
          <Badge variant="secondary">{posts.length} total</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-6 py-3">Title &amp; slug</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-muted-foreground">
                    Loading articles...
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-muted-foreground">
                    No database articles yet. Until you publish one here, <code>/blog</code> displays the 3 built-in starter guides.
                  </td>
                </tr>
              ) : (
                posts.map((post) => (
                  <tr key={post.id} className="hover:bg-muted/30">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-foreground">{post.title}</p>
                      <p className="text-xs text-muted-foreground">/blog/{post.slug}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="outline">{post.category}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={post.is_published ? 'secondary' : 'outline'}>
                        {post.is_published ? 'Published' : 'Draft'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      {post.published_at ? formatDisplayDate(post.published_at) : '—'}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(post)} aria-label="Edit article">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => void handleDelete(post.id)}
                          aria-label="Delete article"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setModalOpen(false)}
        >
          <Card
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleSave}>
              <div className="flex items-start justify-between border-b border-border px-6 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {editingId ? 'Edit article' : 'New article'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Use blank lines between paragraphs and <code>## Heading</code> for section titles.
                  </p>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => setModalOpen(false)}>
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
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="blog-title">Title</Label>
                    <Input
                      id="blog-title"
                      required
                      value={form.title}
                      onChange={(e) => {
                        const title = e.target.value;
                        setForm((f) => ({
                          ...f,
                          title,
                          slug: editingId ? f.slug : slugify(title),
                        }));
                      }}
                      placeholder="e.g. Low-Salt Tips for Liver Recovery"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="blog-slug">URL slug</Label>
                    <Input
                      id="blog-slug"
                      required
                      value={form.slug}
                      onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                      placeholder="low-salt-tips"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="blog-category">Category</Label>
                    <Input
                      id="blog-category"
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      placeholder="Nutrition / Recovery / Donors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="blog-author">Author</Label>
                    <Input
                      id="blog-author"
                      value={form.author}
                      onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="blog-mins">Reading time (min)</Label>
                    <Input
                      id="blog-mins"
                      type="number"
                      min={1}
                      value={form.reading_minutes}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, reading_minutes: Number(e.target.value || 4) }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="blog-desc">SEO meta description</Label>
                  <Input
                    id="blog-desc"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Short 1–2 sentence summary shown in Google results."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="blog-body">Article body (Markdown-lite)</Label>
                  <Textarea
                    id="blog-body"
                    rows={10}
                    value={form.body_md}
                    onChange={(e) => setForm((f) => ({ ...f, body_md: e.target.value }))}
                    placeholder={'## Section heading\n\nWrite your paragraph here.\n\n- Bullet point 1\n- Bullet point 2'}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">Published</p>
                    <p className="text-xs text-muted-foreground">Visible publicly on /blog when enabled.</p>
                  </div>
                  <Switch
                    checked={form.is_published}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, is_published: v }))}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create article'}
                  </Button>
                </div>
              </CardContent>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
