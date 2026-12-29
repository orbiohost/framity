import { publicPages } from '@/lib/publicPages';
import { abs } from '@/lib/seo';

// /sitemap.xml: every public page. Submit it once in Google Search Console and Bing Webmaster Tools.
// No "last changed" dates: we don't know the real ones, and search engines stop trusting made-up ones.
export default async function sitemap() {
  return (await publicPages()).flatMap((group) => group.pages)
    .map(({ path, priority, changeFrequency }) => ({ url: abs(path), changeFrequency, priority }));
}
