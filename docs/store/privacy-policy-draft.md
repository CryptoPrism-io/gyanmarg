# Polymind privacy policy draft for the mobile apps

This is a draft. It starts from the policy that ships in the app today (`app/src/screens/PrivacyPolicy.tsx`, dated 5 December 2026). It changes only what the code shows to be different or out of date.

It is not legal advice. A lawyer should read it before it is published.

Paths are relative to the worktree root.

This file has two sections.

- "Version 1 mobile app (no sign-in)" is the text for the first store release. Use this one now.
- "Version 2: when sign-in is turned on" is the earlier analysis and draft for a build with sign-in, sync and the League. It is kept whole for later. Do not publish it for version 1 of the app.

# Version 1 mobile app (no sign-in)

## V1.1 What this build does

Version 1 of the Android and iOS app ships without sign-in. Each line below was checked in the code on 2026-12-06. Details and the full evidence are in `data-safety.md`, Part 1.

| Fact | Evidence |
|---|---|
| No sign-in, no account, no sync | `app/src/sync/session.ts:25-27`, `:66`. Measured: "sign-in is hidden in the v1 build" (`docs/store/evidence/android/results.json`). |
| Nothing is sent to the Polymind API | The only calls are `app/src/sync/api.ts:12` and `app/src/league/api.ts:25`. Both are behind the sync engine, which never loads. |
| No analytics in the app | `app/src/lib/analytics.ts:22`, `:81`. `VITE_ANALYTICS` is not set for the mobile build. |
| Lessons are inside the app | Measured: a lesson never opened before read with the network cut. |
| Progress and settings are kept on the phone, with a second copy in the app's native storage | `app/src/native/storage.ts:14-33`. Measured: progress came back after the web storage was emptied. |
| Android's own backup is on | `android:allowBackup="true"` (`app/android/app/src/main/AndroidManifest.xml:4`) |
| Share, save image and export backup go through the phone's share sheet | `app/src/native/shims.ts:18-33`, `app/src/lib/saveFile.ts:7-13` |
| A share link can hold a first name, streak days, lessons read, hours read, a module ID and a lesson ID | `app/src/share/invite.ts:61-83`. The name is on by default (`app/src/state/migrate.ts:176`). The switch is in the share sheet (`app/src/share/ShareSheet.tsx:404-410`). No league rank or tier, because there is no league. |
| Listen uses the phone's speech engine | `app/src/native/shims.ts:38-41` |
| Outside links open in the system browser | `app/src/native/setup.ts:15-34` |

Three things in the build do not match the plain story yet. They are open items in `data-safety.md`.

1. The built Android release declares the advertising ID permission, through the Facebook SDK that the unused sign-in plugin pulls in. The policy text below says "We do not use advertising or advertising identifiers". That is true of what the code does. Fix the build so the manifest agrees.
2. `app/index.html:139-141` asks the web view to open connections to Google's Firebase hosts at start-up. No app data is sent. The draft below does not claim "the app never connects to any server" for this reason.
3. The League tab still shows on the You page, with a line that says leagues need sign-in.

## V1.2 What to publish, and where

There is one website and one app, and they behave differently. The website can have sign-in, sync and the League. The version 1 app cannot.

- The store's privacy policy link should lead to a page that covers the app. The simplest honest page is the version 2 draft text with the app section below added near the top. A reader of the website still needs the sign-in sections.
- The in-app Privacy page (`app/src/screens/PrivacyPolicy.tsx`) is the website's text. In the app it describes sign-in and a League that the app does not have (`PrivacyPolicy.tsx:57-84`). The Terms page does the same (`app/src/screens/TermsOfService.tsx:48`, `:65-78`). Add the app section there too, or show app-only text in the mobile build. That is a code change. It was not made here.

NEEDS FOUNDER INPUT: One policy page for the website and the app with an app section, or a separate page for the app?

## V1.3 Draft text for the app

Square brackets mark a founder decision or a fact that is not confirmed.

---

## The Polymind app for Android [and iOS], version 1

This section is about the Polymind app from Google Play [and the App Store]. Where it differs from the rest of this policy, this section applies to the app.

### No account

The app has no sign-in. You cannot create an account in it. We do not receive your name, your email address or your reading data from the app.

### What stays on your phone

The app keeps the following on your phone:

- Progress: lessons completed, XP, level, streak, bookmarks and starred cards
- A reading log of each lesson visit: when you started and stopped, how long the page was visible, cards and words read, and the reading mode. It is used only to show your own stats on the You page and to suggest what to read next
- Badges you have earned and the dates you reviewed your notes
- Your settings: reading mode, text size, typeface, palette and the like
- A name, if you type one for share images

The lessons are stored inside the app. You can read them with no network.

[Keep this sentence only if `allowBackup` stays on: On Android, your phone's own backup may copy the app's data to your Google account. You control that in your phone's backup settings. We do not receive that copy.]

### Sharing

When you share a quote, a badge, your streak or your week, the image is drawn on your phone. It is not uploaded to us. The app hands it to your phone's share sheet, and you choose where it goes.

Each share also carries a link to the Polymind website. The link can hold your first name and a few numbers, such as your streak days, lessons read or hours read. The person who opens the link sees them, and our website receives them when the link is opened. You can turn your name off in the share sheet before you share.

### Backup file

You can export a backup file from Settings. The app hands the file to your phone's share sheet. You choose where to keep it. We do not receive it.

### Reading aloud

Listen mode uses the voice built into your phone. The lesson text is passed to that voice. [Some system voices may work online. That is controlled by your phone, not by us.]

### Links

Links that lead outside the app open in your phone's browser. The site you open has its own privacy policy.

### What the app does not do

- It does not count visits or send analytics
- It does not show ads [see open item 1 before publishing: and does not use advertising identifiers]
- It does not take payments
- It does not send push notifications
- It does not ask for your location, contacts, camera, microphone or photos

### Erasing your data

Open Settings, then Your data, then Reset progress. This erases your progress and settings on the phone. You can also clear the app's storage in your phone's settings, or uninstall the app. Because we hold no copy, there is nothing for us to delete.

### Children

The app is not directed at children under 13 years of age.

### Contact

Yogesh Sahu, Grievance Officer, Trinetry Infotech Pvt Ltd
Email: yogesh.sahu@trinetryinfotech.com
Address: 34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India

---

## V1.4 NEEDS FOUNDER INPUT for version 1

1. What public address will host the policy? Both stores need a public link. The live site answers at `https://d38xyhaonwcjz3.cloudfront.net/privacy` with HTTP 200 (checked 2026-12-06). But the raw page has no policy text in it. The text appears only after the script runs. A plain HTML copy on a domain you own is safer. Will there be a custom domain before launch?
2. One policy page for the website and the app with an app section, or a separate page for the app?
3. Will `android:allowBackup` stay `true`? If yes, keep the backup sentence. If no, set it to `false` and delete the sentence.
4. Will analytics stay off in the Android and iOS builds? `app/.env.mobile.local` has no `VITE_ANALYTICS` key today.
5. Is analytics on for the website today, and with which provider? Share links from the app open on the website. The repo variable `VITE_ANALYTICS` is set outside the repo.
6. Is CloudFront or S3 access logging on for the website? Share links put a first name in the address. Access logs would store it.
7. Will the Facebook SDK be removed from the Android build, so the advertising line can be published as written?
8. Is the Grievance Officer contact still correct, and is `yogesh.sahu@trinetryinfotech.com` the address you want public on both stores? It is the support email in `firebase.json:9`.
9. Is the registered company name "Trinetry Infotech Pvt Ltd" exactly as it appears on the incorporation papers? The stores will show the legal name of the account.

Questions that only matter with sign-in are in the version 2 section, Part 3. They are: Sign in with Apple at iOS launch, and the number of days deleted records stay in backups.

Three older questions are about data the company may still hold from before. They do not depend on the app, but the policy says "we never handle payments" and lists what we hold, so answer them before any policy is published: rows in `polymind-beta-users`, the old Firestore database, and the Razorpay functions. They are items 6, 7 and 8 in the version 2 section, Part 3.

# Version 2: when sign-in is turned on

Everything from here to the end of the file is the earlier analysis. It describes the website today and a later app build with sign-in. Part 1 lists every change and the reason. Part 2 is the draft text. Part 3 lists the questions only the founder can answer. Line numbers were recorded before later edits. Recheck them before use.

## Part 1. Where the mobile app differs, and where the current text is out of date

| # | Current text | What the code does | Change |
|---|---|---|---|
| 1 | "runs Polymind, available at d38xyhaonwcjz3.cloudfront.net" (`PrivacyPolicy.tsx:28-29`) | There is now an Android app with ID `com.trinetry.polymind` (`app/capacitor.config.ts:4`). An iOS project exists at `app/ios`. It has not been built or run. | Name the website and the apps. |
| 2 | "keeps the following in your browser's local storage" (`:41`) | In the app the same keys live in the app's own web view storage. The key names are in `app/src/state/keys.ts:2-13`. | Say "on your device". |
| 3 | "Without sign-in, none of this leaves your device" (`:51`) | The Android manifest sets `android:allowBackup="true"` (`app/android/app/src/main/AndroidManifest.xml:4`). Android can then copy app data to the user's own Google backup. Whether web view storage is included was not tested. | Either set `allowBackup` to false, or add the backup sentence in the draft. The sentence is in the draft, marked. |
| 4 | "erase it all from Settings, or by clearing your browser's site data" (`:52-53`) | In the app the user clears app storage or uninstalls. Reset in Settings clears progress and settings (`app/src/screens/settings/Data.tsx:168-193`). It does not clear the legacy keys or the server copy. | Reworded. |
| 5 | "It uses Google sign-in" (`:59`) | On iOS the app can also offer Sign in with Apple, behind the flag `VITE_APPLE_SIGNIN` (`app/src/native/platform.ts:13`, `app/src/sync/nativeSignIn.ts:26-33`). It asks Apple for the `email` and `name` scopes (`nativeSignIn.ts:30`). | Add Apple. |
| 6 | "We receive your Google account's name, email address and profile picture link" (`:63`) | Correct. The first sync sends `email`, `displayName` and `photoURL` to the API (`app/src/sync/api.ts:32-36`). The server stores them (`infra/polymind-api/src/index.mjs:33`, `:175-183`) and keeps the email as its own column (`index.mjs:95`). Firebase Authentication also holds an account record. Firebase states that it processes email addresses, device strings and IP addresses, keeps IP addresses "for a few weeks", and runs "only from US data centers" (https://firebase.google.com/support/privacy, read 2026-12-06). | Add the Firebase facts. |
| 7 | "Your progress, reading log and settings are copied to our server" (`:64`) | True but short. The synced document holds: completed lessons, XP, level, streak, starred cards, bookmarks, the reading log, review dates, last lesson viewed (`app/src/sync/wire.ts:36-83`), the name typed in the app, favourite modules and reader settings (`wire.ts:86-96`), and old flashcard data if the device has any (`wire.ts:99-128`). | List them. |
| 8 | "Our server runs on Amazon Web Services (AWS) in the us-east-1 region" (`:65`) | Correct (`infra/polymind-api/README.md:8`). Storage is DynamoDB with point-in-time recovery on (`infra/polymind-api/template.yaml:32-33`). Server logs are kept 30 days (`template.yaml:98`). The log line holds the method, path and error, not the user ID (`index.mjs:231`). | Add backups and logs. |
| 9 | League section (`:72-84`) | Correct. Members get `displayName`, `xp`, `rank` and a `you` flag only (`infra/polymind-api/src/league.mjs:294`). Leaving deletes every league item for the user (`league.mjs:354-372`). The name suggestion is first name plus surname initial (`app/src/league/LeagueTab.tsx:11-14`). | No change. |
| 10 | "the image is drawn on your device. It is not uploaded to us" (`:88-89`) | True for the image. But every share also carries an invite link. The link holds the sharer's first name and some numbers: streak days, lessons, hours, league rank and tier, plus a module or lesson ID (`app/src/share/invite.ts:61-83`). Showing the first name is on by default (`app/src/state/migrate.ts:176`). The user can switch it off in the share sheet (`app/src/share/ShareSheet.tsx:404-410`). The current policy does not mention the link. | Add a paragraph. |
| 11 | "We may count visits ... cookieless analytics" (`:95-97`) | Analytics is off unless the build sets `VITE_ANALYTICS` (`app/src/lib/analytics.ts:22`, `:81`). The mobile env file does not set it, so the app build sends nothing today. This is read from the key names in `app/.env.mobile.local`. When on, it sends page paths and these events: `lesson_started`, `lesson_completed`, `share_sent`, `return_day`, `invite_opened`, `invite_lesson_finished`, each with a `ref` tag (`analytics.ts:80-95`; call sites `app/src/app/Shell.tsx:50`, `app/src/screens/Reader.tsx:124`, `:151`, `app/src/state/progress.ts:46`, `app/src/share/ShareSheet.tsx:240`, `app/src/screens/Invite.tsx:50`). It also keeps two keys on the device: `gyanmarg-ref` and `gyanmarg-visits` (`analytics.ts:23-24`). | Say what is counted. Say the apps do not count visits unless that changes. |
| 12 | "does not collect personal data" (`:96-97`) | The code sends no name, email or user ID to analytics. The provider still receives each request's IP address and device string, like any web server. What it does with them depends on the provider. | Soften the sentence. |
| 13 | "We do not send push notifications" (`:110`) | Correct. No push package in `app/package.json`. The source manifest asks for INTERNET only (`AndroidManifest.xml:41`). | No change. |
| 14 | Sharing list (`:117-120`) | Add Apple when Sign in with Apple is on. The profile picture is loaded straight from Google's servers (`app/src/app/nav/Account.tsx:83`). | Add both. |
| 15 | "To have your synced data deleted, email ..." (`:126-131`) | Email is the only path. The API has no delete route for the user record. Its routes are GET, POST and PATCH on `/users/me` (`infra/polymind-api/src/index.mjs:169-203`). The server role cannot delete from the users table (`template.yaml:119-122`: GetItem and PutItem only). The app has Sign out and Reset only (`Data.tsx:98-100`, `:171-199`). | BLOCKER. Both stores need deletion that starts inside the app. Google also needs a web link. See `data-safety.md`. The draft below describes the path that must be built. |
| 16 | "Synced data stays while you use sync" (`:126`) | Nothing in the code ever removes a user record. Backups: point-in-time recovery keeps deleted data for a while. AWS documents the window as up to 35 days. That number is from general knowledge and was not checked today. | State retention plainly. |
| 17 | "you can read Polymind without an account" (`:34`) | Correct. No route is gated (`CLAUDE.md`, Routing). | No change. |
| 18 | Nothing about old services | The API still has a beta signup route that stores name, email, age and gender (`index.mjs:35`, `:205-211`) in the table `polymind-beta-users` (`template.yaml:39-45`). Nothing in `app/src` calls it. The repo also has a Firestore migration script (`infra/polymind-api/migrate_firestore.py`) and a payments function that uses Razorpay (`functions/src/index.ts:3-30`). | Founder must confirm what still holds data. See Part 3. |
| 19 | "Listen" mode is not mentioned | Listen reads the lesson with the device speech engine (`app/src/reader/Listen.tsx:105-106`; in the app through a plugin, `app/src/native/shims.ts:38-41`). The app sends the lesson text to that engine. Some system voices work online. That part is a guess about devices, not a code fact. | One sentence added, marked. |
| 20 | "Last updated: 5 December 2026" (`:20`) | The date must change when this is published. The same text must replace the in-app page so the app and the store link match. | Update both. |

## Part 2. Draft text

Square brackets mark a founder decision or a fact that is not confirmed.

---

# Privacy Policy

Last updated: [DATE OF PUBLICATION]

Trinetry Infotech Pvt Ltd, 34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India

## 1. Introduction

Trinetry Infotech Pvt Ltd ("we", "us", "our") runs Polymind. Polymind is a website at [SITE ADDRESS] and an app for Android [and iOS]. This policy covers all of them.

We handle personal information in line with the Information Technology Act, 2000 and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.

In short: you can read Polymind without an account. Your reading data stays on your device unless you choose to sign in. Polymind is free, so we never handle payment details.

## 2. What stays on your device

Polymind keeps the following on your device:

- Progress: lessons completed, XP, level, streak, bookmarks and starred cards
- A reading log of each lesson visit: when you started and stopped, how long the page was visible, cards and words read, and the reading mode. It is used only to show your own stats on the You page and to suggest what to read next
- Badges you have earned and the dates you reviewed your notes
- Your settings: reading mode, text size, typeface, palette and the like
- A name, if you type one for share images

Without sign-in, we do not receive any of this. Lessons and app files are also stored on your device.

[Keep this sentence only if `allowBackup` stays on: On Android, your phone's own backup may copy app data to your Google account. You control that in your phone's backup settings.]

You can export a backup file from Settings. You can erase your progress and settings from Settings. You can remove everything by clearing the app's storage, uninstalling the app, or clearing site data in your browser.

## 3. Optional sign-in and sync

Signing in is optional. On Android and the web you sign in with Google. [On iPhone and iPad you can sign in with Google or with Apple.] Sign-in runs through Google Firebase Authentication.

If you sign in:

- We receive your name, email address and profile picture link from Google. [From Apple we receive your name and your email address. Apple lets you hide your real email address.]
- Firebase Authentication keeps an account record for you. Google states that Firebase Authentication also processes IP addresses and device information for security, and that it runs in the United States.
- A copy of your reading data goes to our server so it can sync between your devices. The copy holds your completed lessons, XP, level, streak, starred cards, bookmarks, reading log, review dates, the last lesson you opened, your favourite modules, your reading settings and the name you typed in the app.
- Our server runs on Amazon Web Services (AWS) in the us-east-1 region (United States).

Sign-in is used only for sync and the weekly League. We do not use it to send you email.

## 4. The weekly League

The League is optional and open only to signed-in readers. If you join, the display name you choose and your XP for the week are visible to the other readers in your league (up to 30 people). Your weekly XP is worked out on our server from your synced reading log. Your email is never shown. The name field starts as your first name and surname initial, and you can change it before you join.

You can leave the League at any time. Leaving deletes your League entries, including your display name and weekly XP.

## 5. Sharing lessons and invite links

When you share a lesson, quote, badge, streak or week, the image is drawn on your device. It is not uploaded to us. Where it goes next depends on the app or person you choose to share it with.

Each share also carries a link. The link can hold your first name and a few numbers, such as your streak days, lessons read, hours read or league place. The person who opens the link sees them. You can turn your name off in the share sheet before you share.

## 6. Counting visits

On the website we may count visits with a cookieless analytics service. It counts which pages and lessons are opened, when a lesson is started or finished, when something is shared, and whether a reader comes back on a later day. It does not use cookies and we do not send it your name, email or account. Like any web service, it receives the IP address and browser details of each request.

Links we post may carry a campaign tag such as `?ref=` so we can tell which post a visit came from. The tag names the post, not you. The first tag your browser arrives with is kept on your device.

[The Android and iOS apps do not count visits. Remove this sentence if analytics is ever turned on in the app builds.]

## 7. Reading aloud

Listen mode uses the voice built into your device or browser. The lesson text is passed to that voice. [Some system voices may work online. That is controlled by your device, not by us.]

## 8. What we do not do

- We do not take payments or store any card or bank details
- We do not use advertising or advertising identifiers
- We do not sell, rent or trade your personal information
- We do not send push notifications or marketing email
- We do not ask for your location, contacts, camera, microphone or photos

## 9. Sharing with others

We share data only in these cases:

- Google Firebase: handles sign-in, under Google's Privacy Policy
- Google: serves your profile picture when you are signed in with Google
- [Apple: handles Sign in with Apple, under Apple's Privacy Policy]
- Amazon Web Services: hosts the website and, if you sign in, stores your synced data
- [Analytics provider name, website only]
- Other league members: see your League display name and weekly XP, as described above
- Legal requirements: if required by law, court order or a government authority

## 10. Keeping and deleting data

Data on your device stays until you erase it.

Synced data stays on our server until you delete your account.

[This paragraph describes a feature that does not exist yet. Do not publish it until it is built.] You can delete your account in the app: open Settings, then Your data, then Delete account. This deletes your synced data, your League entries and your sign-in account. You can also ask for deletion at [DELETION WEB PAGE ADDRESS] without opening the app.

You can also email yogesh.sahu@trinetryinfotech.com from the address you signed in with.

After deletion, copies can remain in our backups for up to [NUMBER] days, and in Google's systems for the time Google states. Server logs are kept for 30 days and do not hold your name or email.

Leaving the League deletes your League entries straight away.

## 11. Data security

All traffic to Polymind uses HTTPS. Our server accepts a request only with a valid sign-in token, and each reader can read and change only their own data. No system is entirely secure. If a breach affects you, we will tell you and the relevant authorities as the law requires.

## 12. Your rights

You can ask us to:

- Access: send you a copy of the data we hold about you
- Correct: fix data that is wrong
- Delete: delete your account and synced data
- Withdraw consent: stop syncing by signing out, and delete what is stored

Contact our Grievance Officer (Section 14). We will respond within 30 days.

## 13. Children's privacy

Polymind is not directed at children under 13 years of age. We do not knowingly collect personal information from children under 13. If you believe we have, please contact us and we will delete it promptly.

## 14. Grievance Officer

In accordance with the IT Act 2000 and SPDI Rules 2011, the following person is our Grievance Officer:

Yogesh Sahu, Grievance Officer, Trinetry Infotech Pvt Ltd
Email: yogesh.sahu@trinetryinfotech.com
Address: 34/A Gulmoher, Centrepoint, Near WNC NGR, Vadgaon Sheri, Pune 411014, Maharashtra, India

We will acknowledge your complaint within 48 hours and try to resolve it within 30 days.

## 15. Changes to this policy

We may update this Privacy Policy. The "Last updated" date at the top shows the latest version. If we ever add paid options, we will update this policy before they start.

## 16. Governing law

This Privacy Policy is governed by the laws of the Republic of India. Any disputes under this policy are subject to the exclusive jurisdiction of the courts in Pune, Maharashtra, India.

---

## Part 3. NEEDS FOUNDER INPUT (version 2 section)

Items 3 and 10 matter only with sign-in. The rest also appear in the version 1 list or in its note on old data.

1. What public address will host this policy? Both stores need a public link. The live site answers at `https://d38xyhaonwcjz3.cloudfront.net/privacy` with HTTP 200 (checked 2026-12-06). But the raw page has no policy text in it. The text appears only after the script runs. A plain HTML copy on a domain you own is safer. Will there be a custom domain before launch?
2. Will `android:allowBackup` stay `true`? If yes, keep the backup sentence in Section 2. If no, set it to `false` and delete the sentence.
3. Will Sign in with Apple be on at iOS launch? Apple's guideline 4.8 says an app that uses Google sign-in must also offer a login that can hide the user's email. So for iOS the answer most likely has to be yes.
4. Is analytics on for the website today, and with which provider? The repo variable `VITE_ANALYTICS` is set outside the repo. Name the provider in Section 9, or delete that line.
5. Will analytics stay off in the Android and iOS builds? `app/.env.mobile.local` has no `VITE_ANALYTICS` key today.
6. Does the table `polymind-beta-users` hold any rows? If it does, it holds names, emails, ages and genders. Delete them or add a section to the policy.
7. Is the old Firestore database deleted? `infra/polymind-api/migrate_firestore.py` moved users out of it. If a copy still exists, it is a second place that holds user data.
8. Are the Razorpay functions in `functions/src/index.ts` deployed anywhere? The policy says we never handle payments.
9. Is CloudFront or S3 access logging on for the website? Invite links put a first name in the address. Access logs would store it.
10. How many days do deleted records stay in backups? The draft has a blank. The answer depends on the DynamoDB point-in-time recovery window on the live tables.
11. Is the Grievance Officer contact still correct, and is `yogesh.sahu@trinetryinfotech.com` the address you want public on both stores? It is the support email in `firebase.json:9`.
12. Is the registered company name "Trinetry Infotech Pvt Ltd" exactly as it appears on the incorporation papers? The stores will show the legal name of the account.
