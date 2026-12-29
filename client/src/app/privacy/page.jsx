import { A, LegalPage } from '@/features/legal/LegalPage';
import { contactEmail } from '@/lib/contact';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Privacy Policy | Framity',
  description: 'What Framity collects, why, which services receive your files, how long they are kept, and how to delete them.',
  path: '/privacy',
});

// Change this with every change to the text below.
const UPDATED = '29 December 2026';

const sections = (mail) => [
  {
    id: 'who-we-are',
    title: 'Who we are',
    body: (
      <>
        <p>Framity is a video editor and caption tool, run by Orbio in India. In this policy, &ldquo;we&rdquo; means Orbio, and &ldquo;Framity&rdquo; means the website framity.com and our apps.</p>
        <p>For anything about your data, write to <A href={`mailto:${mail}`}>{mail}</A>.</p>
      </>
    ),
  },
  {
    id: 'what-we-collect',
    title: 'What we collect',
    body: (
      <ul>
        <li><strong>Your account:</strong> name, email address and password, which we store only as a hash. You can add a profile picture. If you sign in with Google, we receive your name, email address and Google account ID.</li>
        <li><strong>Your files and projects:</strong> the videos, photos, audio and fonts you upload or record, and the transcripts, captions, edits, comments and exports made from them.</li>
        <li><strong>What you ask the AI:</strong> your requests, its answers, and any shop details or styles you save for it.</li>
        <li><strong>Payments:</strong> your plan, orders and invoices, and billing details such as name, address, phone number and GSTIN if you give them. Razorpay takes your card, UPI or bank details. We do not receive or store full card numbers.</li>
        <li><strong>Use of the service:</strong> credits used, storage used, when you last signed in, links you import, and technical data such as your IP address, which we use for security and to limit abuse.</li>
      </ul>
    ),
  },
  {
    id: 'how-we-use-it',
    title: 'How we use it',
    body: (
      <>
        <p>We use your data to:</p>
        <ul>
          <li>run your account, and store, edit, caption and export your videos;</li>
          <li>carry out the AI features you choose to use;</li>
          <li>take payments, count credits and issue GST invoices;</li>
          <li>send messages about your account, such as a password reset;</li>
          <li>answer you, fix problems, and prevent fraud and misuse;</li>
          <li>meet our legal duties.</li>
        </ul>
        <p>We do not sell your personal data, and we do not use your files to train AI models of our own.</p>
      </>
    ),
  },
  {
    id: 'ai-features',
    title: 'What happens when you use AI features',
    body: (
      <>
        <p>Some features need another company&rsquo;s service. The material a feature needs is sent there when you use it:</p>
        <ul>
          <li><strong>Captions and translation:</strong> the sound of your video and its transcript are processed by Cueito, or by speech software we run on Modal&rsquo;s servers.</li>
          <li><strong>AI voices, music and photo cutouts:</strong> your text, music description or photo goes to Cueito.</li>
          <li><strong>AI Editor and Assistant:</strong> your request, a description of your project, what is said in it, and small copies of your photos and videos go to Google (Gemini), to Cueito, or to both, depending on the model. We delete the file copies we upload to Google after use. Any that remain expire there within 48 hours.</li>
          <li><strong>AI assistants you connect yourself,</strong> such as Claude or ChatGPT, can read and change your projects within the access you give them. Their own privacy policies apply. You can disconnect them in Framity at any time.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'who-receives-data',
    title: 'Who else receives data',
    body: (
      <>
        <p>Besides the AI services above, these companies process data for us or for a feature you use:</p>
        <ul>
          <li><strong>Cloudflare</strong> stores your files and helps deliver the website.</li>
          <li><strong>MongoDB Atlas</strong> hosts our database.</li>
          <li><strong>Razorpay</strong> handles payments.</li>
          <li><strong>Google</strong> provides sign-in, if you choose it.</li>
          <li><strong>Resend</strong> delivers account emails.</li>
          <li><strong>Font and file libraries,</strong> such as Google Fonts, jsDelivr and Hugging Face, supply fonts, emoji and on-device tools to your browser. They see your IP address, as any website does.</li>
        </ul>
        <p>People you invite to a project can see that project, and your name on it and its comments. We may also share data when the law requires it, to protect people or our rights, or with a new owner if the business is transferred.</p>
        <p>Some of these companies work outside India, so your data may be processed in other countries.</p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <>
        <p>We use a cookie to keep you signed in, and a short-lived one during Google sign-in. Your browser also stores your settings and copies of Studio projects and media, so the editor is fast and keeps unsaved work.</p>
        <p>We do not use advertising or tracking cookies. Razorpay may set its own cookies when you pay. If you clear your browser&rsquo;s data, you are signed out, and Studio work that has not synced yet is lost.</p>
      </>
    ),
  },
  {
    id: 'how-long',
    title: 'How long we keep data',
    body: (
      <ul>
        <li><strong>Free plan:</strong> source videos of caption projects are deleted automatically, currently 7 days after the project is created. A video also used in a Studio project or in Storage is kept.</li>
        <li><strong>Paid plans:</strong> files stay until you delete them. If your plan ends and you move to the Free plan, the Free plan&rsquo;s time limit applies.</li>
        <li><strong>Captions, projects and exports</strong> stay until you delete them or your account.</li>
        <li><strong>After you delete your account,</strong> we remove your profile, projects and files. We keep invoices and payment records for tax and accounting, records of imported links so we can handle copyright complaints, and a hash of your email address so the free credits are given only once.</li>
      </ul>
    ),
  },
  {
    id: 'your-choices',
    title: 'Your choices and rights',
    body: (
      <>
        <p>You can change your details or delete your account on your <A href="/account">Account page</A>, and delete files and projects at any time. Deleting an account cannot be undone, so export what you need first.</p>
        <p>You can also ask us for a copy of your personal data, ask us to correct or erase it, withdraw your consent, or name someone to act for you if you die or cannot act yourself. Write to <A href={`mailto:${mail}`}>{mail}</A> from the email address of your account. Withdrawing consent may mean that some features stop working for you.</p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: <p>We send data over encrypted connections, store passwords and access tokens as hashes, and limit who can reach our systems. No online service is completely secure. If a breach affects your personal data, we will tell you and the authorities as the law requires.</p>,
  },
  {
    id: 'children',
    title: 'Children',
    body: <p>Framity is for people aged 18 and over. If you believe a child has given us personal data, write to us and we will delete it.</p>,
  },
  {
    id: 'other-people',
    title: 'Other people in your videos',
    body: <p>Your videos may show or name other people. You are responsible for having their permission, where it is needed, before you upload the material or use AI features on it.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>When we change this policy, we update this page and the date at the top. If a change matters to how we use your data, we will also tell you in Framity or by email.</p>,
  },
  {
    id: 'contact',
    title: 'Questions and complaints',
    body: <p>Write to <A href={`mailto:${mail}`}>{mail}</A> with &ldquo;Privacy&rdquo; in the subject. If our answer does not settle a complaint, you may take it to the Data Protection Board of India or the authority where you live. The rules for using Framity are in our <A href="/terms">Terms of Service</A>.</p>,
  },
];

export default async function PrivacyPage() {
  return <LegalPage title="Privacy Policy" text="What we collect, who receives it, and how you can delete it." path="/privacy" updated={UPDATED} sections={sections(await contactEmail())} />;
}
