import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { Footer, PageHero } from '@/features/landing/sections';
import { SUPPORT_EMAILS } from '@/lib/contact';
import { breadcrumbLd } from '@/lib/seo';

const LINK = 'text-brand-soft underline underline-offset-2 decoration-brand-soft/40 hover:decoration-brand-soft';

/** A link inside the text: to a page of ours, or an email address. */
export function A({ href, children }) {
  return href.startsWith('/') ? <Link href={href} className={LINK}>{children}</Link> : <a href={href} className={LINK}>{children}</a>;
}

/** Our support addresses, "a or b". */
export function Mail() {
  return SUPPORT_EMAILS.map((mail, i) => (
    <span key={mail}>{i > 0 && ' or '}<A href={`mailto:${mail}`}>{mail}</A></span>
  ));
}

/**
 * The Privacy Policy and the Terms of Service.
 * updated: the day the text last changed, in words. sections: [{ id, title, body }], body is JSX.
 */
export function LegalPage({ title, text, path, updated, sections }) {
  return (
    <div className="font-apple">
      <JsonLd data={breadcrumbLd([[title, path]])} />
      <PageHero compact title={title} text={text}>
        <p className="mt-5 text-[14px] text-white/55">Last updated: {updated}</p>
      </PageHero>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-24 grid gap-10 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="On this page" className="lg:sticky lg:top-24 self-start">
          <h2 className="text-[13px] font-semibold text-white">On this page</h2>
          <ol className="mt-3 grid sm:grid-cols-2 lg:grid-cols-1 gap-x-6">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block py-1.5 text-[14px] leading-snug text-white/55 hover:text-white transition-colors">{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="max-w-[68ch] space-y-12">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="text-[23px] leading-tight font-semibold tracking-[-0.02em] text-white">{s.title}</h2>
              <div className="mt-4 space-y-4 text-[16px] leading-[1.7] text-white/70 [&_strong]:font-semibold [&_strong]:text-white/90 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2.5 [&_ul]:marker:text-white/30">
                {s.body}
              </div>
            </section>
          ))}
        </article>
      </div>
      <Footer />
    </div>
  );
}
