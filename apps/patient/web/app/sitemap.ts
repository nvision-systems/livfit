import type { MetadataRoute } from 'next';
import { blogPostsRepo, isSupabaseConfigured } from '@livfit/lib';
import { BLOG_ARTICLES } from '../lib/blog';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://livfit.app';

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/login`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/signup`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  let articleEntries: { slug: string; date: string }[] = BLOG_ARTICLES.map((a) => ({
    slug: a.slug,
    date: a.publishedAt,
  }));

  if (isSupabaseConfigured) {
    try {
      const dbPosts = await blogPostsRepo.listPublished();
      if (dbPosts.length > 0) {
        articleEntries = dbPosts.map((p) => ({
          slug: p.slug,
          date: p.published_at ?? p.created_at,
        }));
      }
    } catch {
      // Fallback to starter guides
    }
  }

  const articleRoutes: MetadataRoute.Sitemap = articleEntries.map((entry) => ({
    url: `${baseUrl}/blog/${entry.slug}`,
    lastModified: new Date(entry.date),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...articleRoutes];
}
