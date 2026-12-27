export interface BlogArticle {
  slug: string;
  title: string;
  description: string;
  category: string;
  publishedAt: string; // ISO YYYY-MM-DD for <time> & sitemap
  readingMinutes: number;
  author: string;
  sections: {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }[];
}

export const BLOG_ARTICLES: readonly BlogArticle[] = [
  {
    slug: 'low-salt-liver-transplant-diet',
    title: 'Low-Salt Eating After a Liver Transplant: Practical Daily Tips',
    description:
      'Simple South Asian and everyday meal swaps to stay under your daily sodium and fluid limits without losing flavor.',
    category: 'Nutrition',
    publishedAt: '2026-12-20',
    readingMinutes: 4,
    author: 'LIVfit Clinical Nutrition Team',
    sections: [
      {
        heading: 'Why sodium matters during liver recovery',
        paragraphs: [
          'Managing sodium helps prevent fluid retention (edema and ascites) and supports healthy blood pressure while your liver heals and adapts to immunosuppressant medications.',
          'Most patients are guided toward a consistent daily limit set by their care team — tracking both salt and fluid together makes it much easier to spot sneaky high-sodium meals early.',
        ],
      },
      {
        heading: 'Easy everyday swaps',
        paragraphs: [
          'You do not need bland food to keep sodium low. Focus on fresh herbs, roasted spices, and home-cooked portions where you control the salt:',
        ],
        bullets: [
          'Swap packaged pickles, papad, and instant soups for fresh lemon, ginger, garlic, and roasted cumin.',
          'Watch hidden sodium in sauces, bakery biscuits, and restaurant gravies.',
          'Log water, buttermilk, sambar, and tea together toward your daily fluid target.',
        ],
      },
      {
        heading: 'Keep protein steady',
        paragraphs: [
          'Low salt should never mean low protein. Pairing dal, sprouts, curd, or eggs with controlled portions helps preserve muscle strength during recovery.',
        ],
      },
    ],
  },
  {
    slug: 'post-transplant-recovery-milestones',
    title: 'Post-Liver Transplant Recovery Weeks: Gentle Movement Guide',
    description:
      'What safe activity looks like from Week 0 breathing exercises to chair mobility and low-impact indoor walking.',
    category: 'Recovery',
    publishedAt: '2026-12-22',
    readingMinutes: 5,
    author: 'LIVfit Care Team',
    sections: [
      {
        heading: 'Progress by recovery week, not guesswork',
        paragraphs: [
          'After liver transplant or living liver donation, your body rebuilds energy gradually. Safe movement should always match your post-op recovery week and your doctor’s clearance.',
        ],
      },
      {
        heading: 'Typical early-phase movement focus',
        paragraphs: [
          'Always follow your transplant team’s specific instructions. In general, early recovery emphasizes light, consistent routines:',
        ],
        bullets: [
          'Weeks 0–2: Diaphragmatic deep breathing, ankle pumps, and short assisted walks.',
          'Weeks 2–4: Gentle seated chair stretching and posture/shoulder mobility.',
          'Weeks 4–6+: Low-impact indoor walking at a comfortable conversational pace.',
        ],
      },
      {
        heading: 'Know when to pause and message your team',
        paragraphs: [
          'Stop immediately and log a daily check-in (or contact your clinic) if you notice fever, unusual abdominal swelling, yellowing of the eyes, dizziness, or sharp pain.',
        ],
      },
    ],
  },
  {
    slug: 'living-liver-donor-preparation-faq',
    title: 'Living Liver Donor Recovery FAQ: Nutrition, Rest & Check-Ins',
    description:
      'Essential questions answered for living liver donors preparing for surgery and tracking recovery at home.',
    category: 'Donors',
    publishedAt: '2026-12-24',
    readingMinutes: 4,
    author: 'LIVfit Care Team',
    sections: [
      {
        heading: 'How long does liver regeneration take?',
        paragraphs: [
          'The liver has a remarkable ability to regenerate. While energy levels return gradually over several weeks, keeping protein intake adequate, staying hydrated, and avoiding alcohol or unapproved supplements are critical.',
        ],
      },
      {
        heading: 'What should donors track daily?',
        paragraphs: ['A few simple daily habits keep your follow-up visits smooth and reassuring:'],
        bullets: [
          'Daily meals and fluid intake against your nutritionist’s targets.',
          'Gentle mobility sessions cleared for your recovery week.',
          'Temperature, weight, and any new symptoms like fever or persistent fatigue.',
        ],
      },
    ],
  },
] as const;

export function getBlogArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}

/**
 * Minimal Markdown-lite parser for staff-authored `blog_posts.body_md`.
 * Supports `## Heading`, `- bullet` lines, and blank-line paragraphs.
 */
export function parseMarkdownLite(md: string): BlogArticle['sections'] {
  const sections: BlogArticle['sections'] = [];
  let current: BlogArticle['sections'][number] = { heading: '', paragraphs: [] };

  const pushCurrent = () => {
    if (current.heading || current.paragraphs.length > 0 || (current.bullets?.length ?? 0) > 0) {
      sections.push(current);
    }
  };

  for (const rawLine of md.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      pushCurrent();
      current = { heading: line.slice(3).trim(), paragraphs: [] };
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!current.bullets) current.bullets = [];
      current.bullets.push(line.slice(2).trim());
    } else {
      current.paragraphs.push(line);
    }
  }
  pushCurrent();
  return sections;
}
