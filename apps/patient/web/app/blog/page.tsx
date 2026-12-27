import type { Metadata } from 'next';
import Link from 'next/link';
import { blogPostsRepo, formatDisplayDate, isSupabaseConfigured } from '@livfit/lib';
import { Badge, Button, Card, CardContent, LiverCareIcon } from '@livfit/ui';
import { ArrowRight, Clock } from 'lucide-react';
import { BLOG_ARTICLES } from '../../lib/blog';

export const revalidate = 3600; // ISR: max ~1 Supabase read per hour for low egress

export const metadata: Metadata = {
  title: 'LIVfit Blog — Liver Transplant Recovery, Diet & Mobility Guides',
  description:
    'Clinically grounded guides on low-salt liver transplant nutrition, recovery week movement, and living liver donor care.',
  openGraph: {
    title: 'LIVfit Blog — Liver Transplant Recovery & Nutrition',
    description:
      'Practical low-salt diet tips, safe post-op recovery milestones, and donor preparation FAQs.',
    type: 'website',
  },
};

export default async function BlogIndexPage() {
  let articles: {
    slug: string;
    title: string;
    description: string;
    category: string;
    publishedAt: string;
    readingMinutes: number;
  }[] = [...BLOG_ARTICLES];

  if (isSupabaseConfigured) {
    try {
      const dbPosts = await blogPostsRepo.listPublished();
      if (dbPosts.length > 0) {
        articles = dbPosts.map((p) => ({
          slug: p.slug,
          title: p.title,
          description: p.description,
          category: p.category,
          publishedAt: (p.published_at ?? p.created_at).slice(0, 10),
          readingMinutes: p.reading_minutes,
        }));
      }
    } catch {
      // Fallback to starter guides if blog_posts table isn't created yet
    }
  }

  return (
    <div data-role="recipient" className="min-h-screen bg-slate-50/60">
      <header className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <LiverCareIcon size={34} className="rounded-lg" />
            <span className="font-logo text-lg tracking-wider text-slate-900">LIVFIT</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-2xl space-y-3">
          <Badge variant="secondary">LIVfit Care Guides</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Liver transplant recovery, simplified.
          </h1>
          <p className="text-base text-muted-foreground">
            Practical, zero-fluff guides on low-salt nutrition, safe movement by recovery week, and living liver donor care.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <Card
              key={article.slug}
              className="flex flex-col border-border/70 bg-white shadow-sm transition-shadow hover:shadow-md"
            >
              <CardContent className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">{article.category}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> {article.readingMinutes} min read
                  </span>
                </div>

                <h2 className="text-lg font-bold leading-snug text-foreground">
                  <Link href={`/blog/${article.slug}`} className="hover:text-primary hover:underline">
                    {article.title}
                  </Link>
                </h2>

                <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                  {article.description}
                </p>

                <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                  <time dateTime={article.publishedAt} className="text-muted-foreground">
                    {formatDisplayDate(article.publishedAt)}
                  </time>
                  <Link
                    href={`/blog/${article.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Read guide <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-primary/20 bg-secondary/40">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-foreground">
                Track your diet, fluid, salt &amp; recovery daily
              </h2>
              <p className="text-sm text-muted-foreground">
                Built for liver transplant recipients, living donors, and their clinical care teams.
              </p>
            </div>
            <Link href="/signup">
              <Button className="shrink-0">Create free account</Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
