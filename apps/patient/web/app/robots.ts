import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://livfit.app';

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/blog', '/login', '/signup', '/privacy', '/terms'],
        disallow: [
          '/home',
          '/nutrition',
          '/workouts',
          '/messages',
          '/profile',
          '/notifications',
          '/onboarding',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
