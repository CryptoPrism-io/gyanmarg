import { Link } from 'react-router-dom';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-lg font-semibold text-accent mb-3 pb-2 border-b border-rule">
        {title}
      </h2>
      <div className="space-y-3 text-ink-2 leading-relaxed text-sm">{children}</div>
    </section>
  );
}

export function TermsOfService() {
  return (
    <div className="text-ink">
      <article className="max-w-3xl mx-auto px-6 py-12">
        <div className="mb-10">
          <h1 className="text-3xl font-normal text-ink mb-2">Terms of Service</h1>
          <p className="text-ink-2 text-sm">Last updated: 7 December 2026</p>
          <p className="text-ink-2 text-sm mt-1">
            Trinetry Infotech Private Limited &mdash; 34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India
          </p>
        </div>

        <Section title="1. Acceptance of Terms">
          <p>
            These Terms of Service (&ldquo;Terms&rdquo;) are an agreement between you (&ldquo;you&rdquo;) and Trinetry
            Infotech Pvt Ltd (&ldquo;Company,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) about your use of Polymind
            (&ldquo;Polymind&rdquo; or &ldquo;the Service&rdquo;), available at d38xyhaonwcjz3.cloudfront.net.
          </p>
          <p>
            By using Polymind you agree to these Terms and to our{' '}
            <Link to="/privacy" className="text-accent hover:underline transition">Privacy Policy</Link>.
            If you do not agree, please do not use Polymind.
          </p>
        </Section>

        <Section title="2. What Polymind Is">
          <p>
            Polymind is a reading app of short lessons, grouped into modules and levels. It provides:
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>72 modules with 5,173 short lessons</li>
            <li>9 ways to read a lesson, from cards and book pages to listening and speed reading</li>
            <li>XP, levels, a daily streak and badges, which you can hide in Settings</li>
            <li>Your own reading stats, notes and suggested next lessons on the You page</li>
            <li>An optional weekly League for signed-in readers</li>
          </ul>
          <p className="mt-3">
            We may change, add or remove lessons and features at any time.
          </p>
        </Section>

        <Section title="3. Price">
          <div className="bg-ink/5 border border-rule p-4">
            <p className="text-ink font-medium">Polymind is free.</p>
            <p className="text-ink-2 mt-1">
              There are no payments, subscriptions or paid plans, and we do not ask for card or bank
              details. If paid options are offered in future, we will update these Terms before they start.
            </p>
          </div>
        </Section>

        <Section title="4. Sign-in">
          <p>
            You can read every lesson without an account. Signing in with Google is optional and is used
            only to sync your progress between devices and to join the weekly League. If you sign in, you
            are responsible for activity on your account and should keep your Google account secure.
          </p>
          <p>
            The Android and iPhone apps do not offer sign-in, sync or the League in this version. Reading
            in the apps needs no account.
          </p>
        </Section>

        <Section title="5. The League">
          <p>
            If you join a League, the display name you choose and your weekly XP are shown to the other
            readers in your league (up to about 30). Choose a name you are happy for them to see. Names that
            impersonate someone, contain links or email addresses, or are abusive may be removed. You can
            leave the League at any time, and leaving deletes your League entry.
          </p>
        </Section>

        <Section title="6. Intellectual Property">
          <p>
            The lessons, software, graphics and the &ldquo;Polymind&rdquo; name are owned by or licensed to Trinetry
            Infotech Pvt Ltd and are protected by applicable intellectual property laws, including the
            Copyright Act, 1957 (India). The books and works that lessons mention belong to their authors.
          </p>
          <p>
            You may read and share Polymind for your own personal, non-commercial use, including sharing
            links and the share images the app makes. You may not:
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>Copy or republish lessons in bulk outside Polymind</li>
            <li>Use lesson content for commercial purposes without written permission</li>
            <li>Scrape Polymind or reverse-engineer it</li>
          </ul>
        </Section>

        <Section title="7. Acceptable Use">
          <p>By using Polymind, you agree not to:</p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>Use Polymind for any unlawful purpose</li>
            <li>Try to gain unauthorised access to Polymind, its servers or other readers&rsquo; data</li>
            <li>Upload or transmit viruses or other harmful code</li>
            <li>Harass, abuse or impersonate other readers, including through a League display name</li>
            <li>Interfere with or disrupt the Service, including through automated scripts or bots</li>
          </ul>
          <p className="mt-3">
            We may remove a League entry or suspend sync for an account that breaks these rules.
          </p>
        </Section>

        <Section title="8. Disclaimer of Warranties">
          <p>
            Polymind is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, whether
            express or implied. We do not promise that it will always be available or free of errors.
          </p>
          <p>
            Lessons are for general information and learning only. They are not professional advice,
            including medical, financial, legal or psychological advice.
          </p>
        </Section>

        <Section title="9. Limitation of Liability">
          <p>
            To the fullest extent permitted by law, Trinetry Infotech Pvt Ltd and its directors,
            employees and agents are not liable for any indirect, incidental, special or consequential
            damages, or for loss of data, arising from your use of or inability to use Polymind. Because
            Polymind is free, our total liability for any claim is limited to the extent permitted by
            applicable law.
          </p>
        </Section>

        <Section title="10. Ending Use">
          <p>
            You can stop using Polymind at any time. If you signed in and want your synced data deleted,
            email yogesh.sahu@trinetryinfotech.com and we will delete it as described in our Privacy Policy.
          </p>
          <p>
            We may stop providing Polymind, or any part of it, at any time.
          </p>
        </Section>

        <Section title="11. Governing Law and Disputes">
          <p>
            These Terms are governed by the laws of the Republic of India. We will first try to resolve any
            dispute through good-faith discussion. If it is not resolved within 30 days, it will be subject
            to the exclusive jurisdiction of the courts in Pune, Maharashtra, India.
          </p>
        </Section>

        <Section title="12. Changes to These Terms">
          <p>
            We may update these Terms. The &ldquo;Last updated&rdquo; date at the top of this page shows the latest
            version. If we ever introduce paid options, we will update these Terms before any payment is
            taken.
          </p>
        </Section>

        <Section title="13. Contact Us">
          <p>For questions about these Terms, please contact:</p>
          <div className="bg-ink/5 border border-rule p-4 mt-3">
            <p className="text-ink font-medium">Trinetry Infotech Pvt Ltd</p>
            <p className="text-ink-2 mt-1">34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India</p>
            <p className="mt-2">
              <strong className="text-ink">Email:</strong>{' '}
              <a href="mailto:yogesh.sahu@trinetryinfotech.com" className="text-accent hover:underline transition">
                yogesh.sahu@trinetryinfotech.com
              </a>
            </p>
          </div>
        </Section>

        {/* Footer links */}
        <div className="mt-12 pt-8 border-t border-rule flex flex-wrap gap-4 text-sm text-ink-2">
          <Link to="/" className="hover:text-ink-2 transition">Home</Link>
          <Link to="/privacy" className="hover:text-ink-2 transition">Privacy Policy</Link>
          <span>Trinetry Infotech Pvt Ltd &copy; {new Date().getFullYear()}</span>
        </div>
      </article>
    </div>
  );
}

export default TermsOfService;
