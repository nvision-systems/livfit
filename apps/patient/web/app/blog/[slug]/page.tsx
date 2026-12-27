import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { blogPostsRepo, formatDisplayDate, isSupabaseConfigured } from '@livfit/lib';
import { Badge, Button, Card, CardContent, LiverCareIcon } from '@livfit/ui';
import { ArrowLeft, Clock } from 'lucide-react';
import { BLOG_ARTICLES, getBlogArticle, parseMarkdownLite, type BlogArticle } from '../../../lib/blog';

export const revalidate = 3600; // ISR: max ~1 Supabase read per hour per slug

export function generateStaticParams() {
  return BLOG_ARTICLES.map((article) => ({ slug: article.slug }));
}

async function resolveArticle(slug: string): Promise<BlogArticle | null> {
  if (isSupabaseConfigured) {
    try {
      const dbPost = await blogPostsRepo.getPublishedBySlug(slug);
      if (dbPost) {
        return {
          slug: dbPost.slug,
          title: dbPost.title,
          description: dbPost.description,
          category: dbPost.category,
          publishedAt: (dbPost.published_at ?? dbPost.created_at).slice(0, 10),
          readingMinutes: dbPost.reading_minutes,
          author: dbPost.author,
          sections: parseMarkdownLite(dbPost.body_md),
        };
      }
    } catch {
      // Fallback to starter guides if blog_posts table isn't created yet
    }
  }
  return getBlogArticle(slug) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await resolveArticle(slug);
  if (!article) return { title: 'Article not found — LIVfit' };

  return {
    title: `${article.title} — LIVfit`,
    description: article.description,
    openGraph: {
      title: article.title,
      description: article.description,
      type: 'article',
      publishedTime: article.publishedAt,
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await resolveArticle(slug);
  if (!article) notFound();

  return (
    <div data-role="recipient" className="min-h-screen bg-slate-50/60">
      <header className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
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

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/blog"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to all guides
        </Link>

        <article className="space-y-8 rounded-2xl border border-border/70 bg-white p-6 shadow-sm sm:p-10">
          <header className="space-y-4 border-b border-border/60 pb-6">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <Badge variant="secondary">{article.category}</Badge>
              <time dateTime={article.publishedAt}>{formatDisplayDate(article.publishedAt)}</time>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {article.readingMinutes} min read
              </span>
            </div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
              {article.title}
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">{article.description}</p>
            <p className="text-xs font-medium text-muted-foreground">By {article.author}</p>
          </header>

          <div className="space-y-7">
            {article.sections.map((section, sIdx) => (
              <section key={section.heading || sIdx} className="space-y-3">
                {section.heading && (
                  <h2 className="text-xl font-bold text-foreground">{section.heading}</h2>
                )}
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-base leading-relaxed text-foreground/90">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-2 pl-5 text-base leading-relaxed text-foreground/90">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </article>

        <Card className="mt-8 border-primary/20 bg-secondary/40">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-foreground">Ready to track your recovery?</h2>
              <p className="text-sm text-muted-foreground">
                Log meals, hydration, workouts, and symptom check-ins with your care team.
              </p>
            </div>
            <Link href="/signup">
              <Button className="shrink-0">Sign up</Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
