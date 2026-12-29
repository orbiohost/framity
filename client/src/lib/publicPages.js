// Every public page, in groups. Only for server pages. Both site maps are made from this list:
// /sitemap.xml for search engines (app/sitemap.js) and /sitemap for people (app/sitemap/page.jsx).
import { TEMPLATE_CATEGORIES } from '@framity/shared';
import { GUIDES } from '@/features/guides/guides';
import { AI_EDITOR_PAGE, FEATURE_PAGES } from '@/features/landing/featurePages';
import { USE_CASES } from '@/features/seo/useCases';
import { aiEditorOn } from '@/lib/launch';

const page = (label, path, priority, changeFrequency = 'weekly') => ({ label, path, priority, changeFrequency });

export async function publicPages() {
  const features = [...((await aiEditorOn()) ? [AI_EDITOR_PAGE] : []), ...FEATURE_PAGES];
  return [
    {
      title: 'Framity',
      pages: [
        page('Home', '/', 1, 'daily'),
        page('Pricing', '/pricing', 0.8),
        page('About Framity', '/about', 0.4, 'monthly'),
        page('FAQ', '/faq', 0.6, 'monthly'),
        page('Start for free', '/register', 0.5, 'monthly'),
      ],
    },
    {
      title: 'Features',
      pages: [page('All features', '/features', 0.9), ...features.map((f) => page(f.nav, `/features/${f.slug}`, 0.9))],
    },
    {
      title: 'Caption generator',
      pages: [page('AI caption generator', '/caption-generator', 0.9), ...USE_CASES.map((u) => page(u.nav, `/caption-generator/${u.slug}`, 0.9))],
    },
    {
      title: 'Caption templates',
      pages: [page('All templates', '/templates', 0.8), ...TEMPLATE_CATEGORIES.map((c) => page(c.name, `/templates/${c.id}`, 0.7))],
    },
    {
      title: 'Guides',
      pages: [page('All guides', '/guides', 0.6), ...GUIDES.map((g) => page(g.title, `/guides/${g.slug}`, 0.5, 'monthly'))],
    },
    {
      title: 'Legal',
      pages: [
        page('Privacy Policy', '/privacy', 0.2, 'monthly'),
        page('Terms of Service', '/terms', 0.2, 'monthly'),
        page('Site map', '/sitemap', 0.2, 'monthly'),
      ],
    },
  ];
}
