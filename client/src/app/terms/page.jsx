import { A, LegalPage } from '@/features/legal/LegalPage';
import { contactEmail } from '@/lib/contact';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Terms of Service | Framity',
  description: 'The rules for using Framity: accounts, your content, AI features, plans, credits, payments, refunds and ending your account.',
  path: '/terms',
});

// Change this with every change to the text below.
const UPDATED = '29 December 2026';

const sections = (mail) => [
  {
    id: 'agreement',
    title: 'These terms',
    body: (
      <>
        <p>These terms are an agreement between you and Orbio, which runs Framity in India. They cover framity.com and our apps. By using Framity, you accept them. If you do not accept them, please do not use Framity.</p>
        <p>If you use Framity for a company, you confirm that you may accept these terms for it. Our <A href="/privacy">Privacy Policy</A> explains how we handle personal data.</p>
      </>
    ),
  },
  {
    id: 'account',
    title: 'Your account',
    body: (
      <ul>
        <li>You must be at least 18 years old.</li>
        <li>Give correct details, and keep your password and access tokens secret. You are responsible for what happens in your account.</li>
        <li>Tell us quickly if you think someone else has used it.</li>
        <li>Do not open several accounts to collect free credits more than once.</li>
      </ul>
    ),
  },
  {
    id: 'your-content',
    title: 'Your content',
    body: (
      <>
        <p>Your videos, photos, audio, text and projects stay yours. You allow us, and the services that work for us, to store, copy, process and display them only as needed to run Framity for you. This permission ends when your content is deleted, except for the records described in our Privacy Policy.</p>
        <p>You confirm that you have the rights and permissions needed for everything you upload or import, including music, footage, and the faces and voices of other people. Keep your own copy of important files. Framity is not a backup service.</p>
      </>
    ),
  },
  {
    id: 'not-allowed',
    title: 'What is not allowed',
    body: (
      <>
        <p>Do not use Framity to:</p>
        <ul>
          <li>break the law, or infringe someone&rsquo;s copyright, trademark or privacy;</li>
          <li>make or share sexual content involving children, or content that threatens, harasses, defrauds or promotes violence or hatred;</li>
          <li>imitate a real person&rsquo;s face or voice without permission, or present AI-made material in a way meant to deceive;</li>
          <li>import videos you have no right to use, or get around another site&rsquo;s protection;</li>
          <li>attack, overload or copy the service, get around its limits, or resell access without our written consent.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'ai',
    title: 'AI features',
    body: (
      <>
        <p>AI can be wrong. Captions, translations, voices, music, cutouts and AI-made videos may contain mistakes, and similar results may be made for other people. Check them before you publish.</p>
        <p>As far as the law allows, we claim no ownership of what you make with Framity. You are responsible for how you use it, including any label for AI-made content that the law or a platform requires. Some AI features are provided by other companies, so they may change or be unavailable at times.</p>
      </>
    ),
  },
  {
    id: 'library',
    title: 'Templates, fonts and sounds',
    body: <p>You may use the templates, graphics, voices, music and sound effects in Framity in the videos you make, including commercial ones. You may not sell or share them as separate files or build a competing library from them. Some items, such as fonts, have their own licences, which also apply.</p>,
  },
  {
    id: 'plans',
    title: 'Plans and credits',
    body: (
      <ul>
        <li>The <A href="/pricing">Pricing page</A> shows what each plan includes: credits, storage, export quality and limits.</li>
        <li>The Free plan&rsquo;s credits are given once, at sign-up. A paid plan&rsquo;s credits are renewed each month while the plan runs, and unused ones do not carry over.</li>
        <li>Credits you buy separately do not expire while your account is open. Credits are not money, and cannot be exchanged for cash or moved to another account.</li>
        <li>When a paid plan ends, your account moves to the Free plan. Its limits then apply, and source videos of caption projects older than the Free plan&rsquo;s time limit (currently 7 days) are deleted. Download what you need before your plan ends.</li>
      </ul>
    ),
  },
  {
    id: 'payments',
    title: 'Payments',
    body: (
      <>
        <p>Prices are in Indian rupees, and GST is added at checkout. Razorpay processes payments, and you get an invoice for each one. You pay for a fixed period, and we do not charge you again automatically. To continue, you renew the plan yourself.</p>
        <p>We may change prices. A new price does not affect a period you have already paid for.</p>
      </>
    ),
  },
  {
    id: 'refunds',
    title: 'Cancellation and refunds',
    body: (
      <>
        <p>There is nothing to cancel: a plan stops at the end of its period unless you renew it. Payments for plans and credits are generally not refundable once made, including for unused time or credits.</p>
        <p>We do refund you if you were charged twice, if you paid and did not receive the plan or credits, or if the law gives you a right to a refund. Write to <A href={`mailto:${mail}`}>{mail}</A> with your invoice number or payment ID. When we refund a payment, we take back the plan or credits it paid for.</p>
      </>
    ),
  },
  {
    id: 'copyright',
    title: 'Copyright complaints',
    body: (
      <>
        <p>If you believe something on Framity infringes your copyright, write to <A href={`mailto:${mail}`}>{mail}</A> with &ldquo;Copyright&rdquo; in the subject. Tell us what the work is, where the copy is, how to reach you, and that you own the rights or act for the owner.</p>
        <p>We may remove the material, and close accounts that infringe repeatedly.</p>
      </>
    ),
  },
  {
    id: 'ending',
    title: 'Ending your account',
    body: (
      <>
        <p>You can delete your account at any time on your <A href="/account">Account page</A>. This deletes your projects and files, and any remaining plan time and credits are lost.</p>
        <p>We may limit, suspend or close an account that breaks these terms, puts others at risk, or if the law requires it. Where we reasonably can, we will tell you why and give you a chance to put it right.</p>
      </>
    ),
  },
  {
    id: 'service',
    title: 'Changes and availability',
    body: <p>We improve Framity all the time, and features may be added, changed or removed. We work to keep it running, but we cannot promise that it will always be available, free of errors, or work on every device. As far as the law allows, Framity is provided &ldquo;as is&rdquo;.</p>,
  },
  {
    id: 'liability',
    title: 'Our responsibility',
    body: (
      <>
        <p>As far as the law allows, we are not responsible for indirect losses, such as lost profit, lost audience or lost data. Our total responsibility for any claim is limited to what you paid us in the 12 months before it arose.</p>
        <p>If someone makes a claim against us because of your content, or because you broke these terms, you agree to cover the reasonable costs that result. Nothing here limits rights or responsibilities that the law does not allow to be limited.</p>
      </>
    ),
  },
  {
    id: 'law',
    title: 'Law and disputes',
    body: <p>The laws of India apply to these terms. Please write to us first, so we can try to settle a problem together. If we cannot, the courts of India decide. Consumer rights that the law gives you are not affected.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: <p>When we change these terms, we update this page and the date at the top. We will tell you about important changes in Framity or by email before they apply. If you keep using Framity after that, you accept the new terms.</p>,
  },
  {
    id: 'contact',
    title: 'Contact',
    body: <p>Questions or complaints about these terms: <A href={`mailto:${mail}`}>{mail}</A>.</p>,
  },
];

export default async function TermsPage() {
  return <LegalPage title="Terms of Service" text="The rules for using Framity, in plain words." path="/terms" updated={UPDATED} sections={sections(await contactEmail())} />;
}
