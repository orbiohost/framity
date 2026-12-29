import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { Footer, PageHero } from '@/features/landing/sections';
import { publicPages } from '@/lib/publicPages';
import { breadcrumbLd, pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Site Map: Every Page on Framity',
  description: 'All the pages of Framity in one place: features, the caption generator, caption templates, guides, pricing and help.',
  path: '/sitemap',
});

export default async function SitemapPage() {
  const groups = await publicPages();
  return (
    <div className="font-apple">
      <JsonLd data={breadcrumbLd([['Site map', '/sitemap']])} />
      <PageHero compact title="Site map" text="Every page on Framity, in one place." />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <section key={group.title}>
            <h2 className="text-[17px] font-semibold text-white">{group.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {group.pages.map(({ label, path }) => (
                <li key={path}>
                  <Link href={path} className="text-[15px] text-white/60 hover:text-white transition-colors">{label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Footer />
    </div>
  );
}
