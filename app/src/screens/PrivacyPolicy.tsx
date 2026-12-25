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

export function PrivacyPolicy() {
  return (
    <div className="text-ink">
      <article className="max-w-3xl mx-auto px-6 py-12">
        <div className="mb-10">
          <h1 className="text-3xl font-normal text-ink mb-2">Privacy Policy</h1>
          <p className="text-ink-2 text-sm">Last updated: 7 December 2026</p>
          <p className="text-ink-2 text-sm mt-1">
            Trinetry Infotech Private Limited &mdash; 34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India
          </p>
        </div>

        <Section title="1. Introduction">
          <p>
            Trinetry Infotech Pvt Ltd (&ldquo;Company,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) runs Polymind, available
            at d38xyhaonwcjz3.cloudfront.net and as apps for Android and iPhone. We handle personal information in line with the Information
            Technology Act, 2000 (&ldquo;IT Act&rdquo;) and the Information Technology (Reasonable Security Practices
            and Procedures and Sensitive Personal Data or Information) Rules, 2011 (&ldquo;SPDI Rules&rdquo;).
          </p>
          <p>
            In short: you can read Polymind without an account, your reading data stays in your browser
            unless you choose to sign in, and Polymind is free, so we never handle payment details.
          </p>
        </Section>

        <Section title="2. What Stays on Your Device">
          <p>
            Polymind keeps the following in your browser&rsquo;s local storage (keys that start with{' '}
            <code className="text-accent bg-ink/5 px-1 rounded">gyanmarg-</code>):
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>Progress: lessons completed, XP, level, streak, bookmarks and starred cards</li>
            <li>A reading log of each lesson visit: when you started and stopped, how long the page was visible, cards and words read, and the reading mode. It is used only to show your own stats on the You page and suggest what to read next</li>
            <li>Badges you have earned and the dates you reviewed your notes</li>
            <li>Your settings: reading mode, text size, typeface, palette and the like</li>
            <li>Your answer, if you give one, that you are 18 or over. A few modules written for adults ask for it once before they open</li>
          </ul>
          <p className="mt-3">
            Without sign-in, none of this leaves your device. Lessons and app files are also stored on your
            device so Polymind works offline. You can export a backup or erase it all from Settings, or by
            clearing your browser&rsquo;s site data.
          </p>
          <p>
            In the Android and iPhone apps the same data is kept inside the app, with a second copy in the
            app&rsquo;s own storage so your progress survives if the phone clears web storage. Deleting the
            app deletes both. On Android, if you have turned on your phone&rsquo;s own backup, the phone may
            include this data in the backup it keeps in your Google account.
          </p>
        </Section>

        <Section title="3. Optional Sign-in and Sync">
          <p>
            Signing in is optional. It uses Google sign-in, provided through Google Firebase
            Authentication. If you sign in:
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>We receive your Google account&rsquo;s name, email address and profile picture link</li>
            <li>Your progress, reading log and settings are copied to our server so they can sync between your devices; badges are worked out again from your progress</li>
            <li>Our server runs on Amazon Web Services (AWS) in the us-east-1 region (United States)</li>
          </ul>
          <p className="mt-3">
            Sign-in is used only for sync and the weekly League. We do not use it to send you email.
          </p>
        </Section>

        <Section title="4. The Android and iPhone Apps">
          <p>
            This version of the apps has no sign-in, no sync and no League, so Sections 3 and 5 do not
            apply to them. The apps do not send your reading data to us, and they do not count visits.
          </p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>All lessons are inside the app, so reading works with no network</li>
            <li>The only permission the Android app asks for is network access, used when you open an outside link or share</li>
            <li>Listen reads aloud with the voices already on your phone; the text is passed to your phone&rsquo;s own speech feature</li>
            <li>Share and Save open your phone&rsquo;s own share sheet; what happens next depends on the app you pick there</li>
          </ul>
        </Section>

        <Section title="5. The Weekly League">
          <p>
            The League is optional and open only to signed-in readers. If you join, the display name you
            choose and your XP for the week are visible to the other readers in your league (up to about 30
            people). Your weekly XP is worked out on our server from your synced reading log. Your email is
            never shown. The name field starts as your first name and surname initial from Google, and you
            can change it before you join.
          </p>
          <p>
            You can leave the League at any time. Leaving deletes your League entries, including your
            display name and weekly XP.
          </p>
        </Section>

        <Section title="6. Share Images">
          <p>
            When you share a lesson, quote or badge, the image is drawn on your device. It is not uploaded
            to us. Where it goes next depends on the app or person you choose to share it with.
          </p>
          <p>
            A share also carries a link back to Polymind. The link names the lesson or module, and it can
            include your first name and a few reading numbers, such as your streak and how many lessons you
            have read. Anyone who opens the link can see these, and so can our website when it is opened.
            Your name is included by default; you can switch it off in the share sheet before you share.
          </p>
        </Section>

        <Section title="7. Counting Visits">
          <p>
            We may count visits to Polymind with a privacy-friendly, cookieless analytics service, to learn
            which pages and lessons are read and which links bring readers in. It does not use cookies,
            does not collect personal data and does not follow you across other websites.
          </p>
          <p>
            Links we post may carry a campaign tag such as <code className="text-accent bg-ink/5 px-1 rounded">?ref=</code>{' '}
            so we can tell which post a visit came from. The tag names the post, not you.
          </p>
        </Section>

        <Section title="8. What We Do Not Do">
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li>We do not take payments or store any card or bank details</li>
            <li>We do not use advertising or advertising cookies</li>
            <li>We do not sell, rent or trade your personal information</li>
            <li>We do not send push notifications or marketing email</li>
          </ul>
        </Section>

        <Section title="9. Sharing with Others">
          <p>We share data only in these cases:</p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li><strong className="text-ink">Google Firebase:</strong> handles Google sign-in, under Google&rsquo;s Privacy Policy</li>
            <li><strong className="text-ink">Amazon Web Services:</strong> hosts the app and, if you sign in, stores your synced data</li>
            <li><strong className="text-ink">Other league members:</strong> see your League display name and weekly XP, as described above</li>
            <li><strong className="text-ink">Legal requirements:</strong> if required by law, court order or a government authority</li>
          </ul>
        </Section>

        <Section title="10. Keeping and Deleting Data">
          <p>
            Data on your device stays until you erase it. Synced data stays while you use sync. To have
            your synced data deleted, email{' '}
            <a href="mailto:yogesh.sahu@trinetryinfotech.com" className="text-accent hover:underline transition">
              yogesh.sahu@trinetryinfotech.com
            </a>{' '}
            from the address you signed in with, and we will delete it. Leaving the League deletes your
            League entries straight away.
          </p>
        </Section>

        <Section title="11. Data Security">
          <p>
            All traffic to Polymind uses HTTPS. Our server accepts a request only with a valid sign-in token,
            and each reader can read and change only their own data. No system is entirely secure; if a
            breach affects you, we will tell you and the relevant authorities as the law requires.
          </p>
        </Section>

        <Section title="12. Your Rights">
          <p>You can ask us to:</p>
          <ul className="list-disc list-inside space-y-1 pl-2">
            <li><strong className="text-ink">Access:</strong> send you a copy of the data we hold about you</li>
            <li><strong className="text-ink">Correct:</strong> fix data that is wrong</li>
            <li><strong className="text-ink">Delete:</strong> delete your synced data</li>
            <li><strong className="text-ink">Withdraw consent:</strong> stop syncing; sign out in Settings and ask us to delete what is stored</li>
          </ul>
          <p className="mt-3">
            Contact our Grievance Officer (Section 14). We will respond within 30 days.
          </p>
        </Section>

        <Section title="13. Children's Privacy">
          <p>
            Polymind is not directed at children under 13 years of age. We do not knowingly collect
            personal information from children under 13. If you believe we have, please contact us and we
            will delete it promptly.
          </p>
        </Section>

        <Section title="14. Grievance Officer">
          <p>
            In accordance with the IT Act 2000 and SPDI Rules 2011, the following person has been
            designated as our Grievance Officer to address complaints and concerns regarding the
            processing of personal data:
          </p>
          <div className="bg-ink/5 border border-rule p-4 mt-3">
            <p className="text-ink font-medium">Yogesh Sahu</p>
            <p className="text-ink-2 mt-1">Grievance Officer &mdash; Trinetry Infotech Pvt Ltd</p>
            <p className="mt-2">
              <strong className="text-ink">Email:</strong>{' '}
              <a href="mailto:yogesh.sahu@trinetryinfotech.com" className="text-accent hover:underline transition">
                yogesh.sahu@trinetryinfotech.com
              </a>
            </p>
            <p className="mt-1">
              <strong className="text-ink">Address:</strong> 34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India
            </p>
            <p className="mt-2 text-ink-2 text-xs">
              We will acknowledge your complaint within 48 hours and endeavour to resolve it within 30 days.
            </p>
          </div>
        </Section>

        <Section title="15. Changes to This Policy">
          <p>
            We may update this Privacy Policy. The &ldquo;Last updated&rdquo; date at the top of this page shows
            the latest version. If we ever add paid options, we will update this policy before they start.
          </p>
        </Section>

        <Section title="16. Governing Law">
          <p>
            This Privacy Policy is governed by the laws of the Republic of India. Any disputes arising
            under this Policy shall be subject to the exclusive jurisdiction of the courts in Pune,
            Maharashtra, India.
          </p>
        </Section>

        {/* Footer links */}
        <div className="mt-12 pt-8 border-t border-rule flex flex-wrap gap-4 text-sm text-ink-2">
          <Link to="/" className="hover:text-ink-2 transition">Home</Link>
          <Link to="/terms" className="hover:text-ink-2 transition">Terms of Service</Link>
          <span>Trinetry Infotech Pvt Ltd &copy; {new Date().getFullYear()}</span>
        </div>
      </article>
    </div>
  );
}

export default PrivacyPolicy;
