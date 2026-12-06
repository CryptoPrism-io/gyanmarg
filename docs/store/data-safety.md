# Polymind data safety and app privacy answers

Answers for the Google Play Data safety form and the Apple App Privacy labels. Each answer names the code that proves it. Paths are relative to the worktree root. Code was read on 2026-12-06 at commit `dcd22d2` plus uncommitted changes.

Store definitions used here were read on 2026-12-06 from:

- Google: https://support.google.com/googleplay/android-developer/answer/10787469
- Apple: https://developer.apple.com/app-store/app-privacy-details/
- Google account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
- Apple account deletion: https://developer.apple.com/support/offering-account-deletion-in-your-app/

## Blockers

### Blocker 1. No account deletion path exists

The app lets a user create an account by signing in. Neither the app nor the API can delete that account.

Evidence:

- The API routes for the user record are GET, POST and PATCH on `/users/me`. There is no DELETE (`infra/polymind-api/src/index.mjs:11-16`, `:169-203`).
- The server's role may only read and write the users table. It has no delete permission (`infra/polymind-api/template.yaml:119-122`: `dynamodb:GetItem`, `dynamodb:PutItem`).
- The only delete route is `DELETE /leagues/me`. It removes league items only (`index.mjs:222-225`, `infra/polymind-api/src/league.mjs:353-372`).
- In the app, the signed-in rows are Sync now, Your league and Sign out (`app/src/screens/settings/Data.tsx:94-100`, `app/src/app/nav/Account.tsx:100-114`).
- "Reset progress" clears the two local stores on the device only (`Data.tsx:177-182`).
- Nothing calls Firebase's delete-user function. A search of `app/src` for `deleteUser`, `deleteAccount` and `reauthenticate` found nothing.
- The policy offers email only (`app/src/screens/PrivacyPolicy.tsx:126-131`).

Why it blocks:

- Google says an app that lets users create an account must "provide users with an in-app path to delete their app accounts and associated data", and must also give a web link where users can ask for deletion.
- Apple says such apps "must also let people initiate deletion of their account within the app", and that apps "should not require people to make a phone call, send an email, use a chat support flow". Email-only fails.
- Apple also says apps with Sign in with Apple "should use the Sign in with Apple REST API to revoke user tokens" on deletion.

What has to exist before submission:

1. A `DELETE /users/me` route that removes the user record and the league items, plus the IAM permission for it.
2. A "Delete account" row in Settings, Your data. It calls the route, deletes the Firebase user, signs out and clears local data.
3. For Sign in with Apple, token revocation as part of the same flow.
4. A public web page that explains deletion and lets a user ask for it without the app. Its link goes in the Play Data safety form.
5. A decision on old records in `polymind-beta-users` (see Founder input).

### Blocker 2. Sync and league calls fail from inside the app today

This is a function bug, not a policy rule. It matters here because the answers below describe sign-in data, and reviewers will test sign-in.

Measured on 2026-12-06 with a CORS preflight to the live API:

| Origin sent | `Access-Control-Allow-Origin` returned |
|---|---|
| `https://d38xyhaonwcjz3.cloudfront.net` | Yes |
| `https://localhost` (Capacitor's default Android origin) | None |
| `capacitor://localhost` (Capacitor's default iOS origin) | None |

The allow list is in `infra/polymind-api/template.yaml:14-16`. It has the website and `http://localhost:5173` only. `app/capacitor.config.ts` sets no custom hostname. So the web view will block `fetch` to `/users/me` and `/leagues/me` (`app/src/sync/api.ts:12`, `app/src/league/api.ts:25`). Sign-in itself may succeed. Sync and the league will then show an error.

Fix: add the two app origins to `AllowedOrigins` and redeploy the stack. The Capacitor default origins are from general knowledge. Confirm them in the web view's console before you change the stack.

## Data map

Every place where data leaves the device.

| # | Data | When | Goes to | Evidence |
|---|---|---|---|---|
| 1 | Google ID token, then name, email, photo link, user ID | User taps Sign in | Google Firebase Authentication | `app/src/sync/nativeSignIn.ts:35-37`, `app/src/sync/firebase.ts:25-28` |
| 2 | Apple ID token with name and email scopes | User taps Sign in with Apple (iOS, flag on) | Apple, then Firebase Authentication | `nativeSignIn.ts:26-33`, `app/src/native/platform.ts:13` |
| 3 | Email, display name, photo link | First sync after sign-in | Polymind API (AWS, us-east-1) | `app/src/sync/api.ts:32-36`, `infra/polymind-api/src/index.mjs:33`, `:175-183`, `:95` |
| 4 | Progress: completed lessons, XP, level, streak, starred cards, bookmarks, review dates, last lesson | Each sync while signed in | Polymind API | `app/src/sync/wire.ts:36-83`, `app/src/sync/engine.ts:39-61` |
| 5 | Reading log: per visit lesson ID, module ID, start, end, active seconds, cards seen, words read, finished or not, mode | Each sync while signed in | Polymind API | `wire.ts:71`, `app/src/state/readingLog.ts:11-22` |
| 6 | Settings, favourite modules, the name typed in the app | Each sync while signed in | Polymind API | `wire.ts:86-96` |
| 7 | Old flashcard data, if the device has any | Each sync while signed in | Polymind API | `wire.ts:99-128`, `engine.ts:18-25` |
| 8 | League display name | User joins the league or renames | Polymind API. Shown to league members. | `app/src/league/api.ts:58-62`, `infra/polymind-api/src/league.mjs:307-338`, `:294` |
| 9 | Weekly XP | Worked out on the server from the reading log | Shown to league members | `league.mjs:53-75`, `:294` |
| 10 | Firebase ID token | Every API call | Polymind API. Verified, not stored. | `api.ts:11-15`, `index.mjs:151-158` |
| 11 | First name and numbers (streak days, lessons, hours, rank, tier, module ID, lesson ID) inside a link | User shares something | Whoever the user sends it to. The website when the link is opened. | `app/src/share/invite.ts:61-83`, `app/src/share/ShareSheet.tsx:140-141`, `:235` |
| 12 | Share image | User shares something | The app the user picks. Never to Polymind. | `ShareSheet.tsx:44-46`, `:235` |
| 13 | Page paths and events | Only if the build sets `VITE_ANALYTICS` | Plausible or GoatCounter | `app/src/lib/analytics.ts:22`, `:80-95` |
| 14 | Request for the profile picture | Signed-in user opens a screen that shows it | Google's image servers | `app/src/app/nav/Account.tsx:83`, `Data.tsx:34` |

Data that never leaves the device without sign-in: everything in rows 3 to 9. Sync starts only when a user is signed in (`engine.ts:40`, `:95-98`). The sync code does not even load on a device that never signed in (`app/src/sync/session.ts:65-80`).

Not present in the app:

- Ads or an advertising ID. No such package in `app/package.json`.
- Payments. Same file.
- Push notifications. Same file. The manifest has no notification permission.
- Location, contacts, camera, microphone, photos, files. The Android manifest asks for `INTERNET` only (`app/android/app/src/main/AndroidManifest.xml:34`).
- Crash reporting. No such package in `app/package.json`.
- Firebase Analytics, Crashlytics or Firestore. The app imports `firebase/app` and `firebase/auth` only (`app/src/sync/firebase.ts:1-2`, `nativeSignIn.ts:6`).

Analytics in the app builds: off today. `VITE_ANALYTICS` is not among the keys in `app/.env.mobile.local`, and with it unset "nothing loads and nothing is sent" (`analytics.ts:5`, `:81`). The answers below assume it stays off in the app. If you turn it on, add the rows marked "if analytics is on".

## Google Play Data safety form

### Top questions

| Question | Answer | Why |
|---|---|---|
| Does your app collect or share any of the required user data types? | Yes | Rows 1 to 9 of the data map |
| Is all of the user data collected by your app encrypted in transit? | Yes | The API is an HTTPS Lambda URL (`infra/polymind-api/README.md:8`). Firebase uses HTTPS. The policy states HTTPS (`PrivacyPolicy.tsx:138`). |
| Which account creation methods does your app support? (The wording of this question is from memory and was not checked today.) | OAuth (Google. Also Apple on iOS only.) | `nativeSignIn.ts:8` |
| Do you provide a way for users to request that their data is deleted? | Today the honest answer is "by email only". This fails the policy. See Blocker 1. After the fix: Yes, with the account deletion web link. | `PrivacyPolicy.tsx:126-131` |
| Delete account URL | NEEDS FOUNDER INPUT. No page exists. | |

### Data types

"Collected" on Play means sent off the device. "Shared" means passed to a third party. Service providers that work only on your behalf do not count as sharing. Google Firebase and AWS are service providers here.

| Play data type | Collected | Shared | Processed ephemerally | Required or optional | Purposes | Evidence |
|---|---|---|---|---|---|---|
| Personal info: Name | Yes | No. See the note on the league. | No | Optional | App functionality, Account management | `api.ts:34`, `wire.ts:92`, `league.mjs:119` |
| Personal info: Email address | Yes | No | No | Optional | App functionality, Account management | `api.ts:33`, `index.mjs:95` |
| Personal info: User IDs | Yes | No | No | Optional | App functionality, Account management | The Firebase user ID is the key of every record (`index.mjs:92`, `:155`) |
| Photos and videos: Photos | No | No | | | | Only a link to the Google profile picture is stored (`api.ts:35`). No photo is read from the device. If Play Console has no better fit, cover the link under "Personal info: Other info". |
| App activity: App interactions | Yes | No | No | Optional | App functionality | Reading log and progress (`wire.ts:36-83`, `readingLog.ts:11-22`) |
| App activity: Other user-generated content | Yes | No | No | Optional | App functionality | League display name, starred cards and bookmarks (`league.mjs:307-308`, `wire.ts:69-70`) |
| App activity: In-app search history | No | No | | | | Search runs on the device over the titles index (`CLAUDE.md`, `SearchDialog.tsx`). No search text is in the synced document (`wire.ts`). |
| App info and performance: Crash logs, Diagnostics | No | No | | | | No crash or diagnostics package |
| Device or other IDs | No | No | | | | No advertising ID and no device ID is read. NEEDS FOUNDER INPUT: confirm against Google's SDK disclosure for Firebase Authentication and Google sign-in before you submit. |
| Location, Financial info, Health and fitness, Messages, Audio, Files and docs, Calendar, Contacts, Web browsing | No | No | | | | Not requested anywhere. Manifest has `INTERNET` only. |

All collected types are optional. A user who never signs in sends none of them (`session.ts:65-80`).

If analytics is on in the app build, add: App activity: App interactions, collected, not shared, purpose Analytics. Events hold lesson IDs, module IDs, reading mode and share kind, with no user ID (`Reader.tsx:124`, `progress.ts:46`, `ShareSheet.tsx:249`).

Note on the league. Other league members see the display name and weekly XP. On Play this is the user's own choice after a clear screen, so it falls under the "user-initiated action" exemption from sharing. It still needs to be in the privacy policy, and it is (`PrivacyPolicy.tsx:72-84`).

Note on invite links. The first name in a share link is sent by the user to people the user picks. That is also user-initiated. The name is on by default (`app/src/state/migrate.ts:176`), so the share sheet toggle (`ShareSheet.tsx:413-416`) is the disclosure. Make sure it is visible before the first share.

## Apple App Privacy labels

Apple's test for "collect" is data sent off the device and kept longer than the request needs. "Linked" means tied to the user's identity, for example through an account. "Tracking" means joining it with other companies' data for ads, or giving it to a data broker.

### Tracking

"Data used to track you": None. There is no ad SDK and no data broker (`app/package.json`). Answer "No" to tracking.

### Data linked to you

All of these are collected only after sign-in. All are stored under the user's Firebase ID, so all are linked.

| Apple data type | Collected | Linked | Tracking | Purpose | Evidence |
|---|---|---|---|---|---|
| Contact Info: Name | Yes | Yes | No | App Functionality | `api.ts:34`, `wire.ts:92` |
| Contact Info: Email Address | Yes | Yes | No | App Functionality | `api.ts:33`, `index.mjs:95` |
| Identifiers: User ID | Yes | Yes | No | App Functionality | `index.mjs:92`, `:155` |
| Usage Data: Product Interaction | Yes | Yes | No | App Functionality | Reading log, progress, streak (`wire.ts:36-83`) |
| User Content: Other User Content | Yes | Yes | No | App Functionality | League display name, starred cards, bookmarks (`league.mjs:307-308`, `wire.ts:69-70`) |

### Data not collected

Location, Health and Fitness, Financial Info, Sensitive Info, Contacts, Browsing History, Search History, Purchases, Diagnostics, Device ID, Advertising Data, Photos or Videos, Audio Data.

If analytics is on in the iOS build, add under "Data not linked to you": Usage Data: Product Interaction, purpose Analytics (`analytics.ts:80-95`).

Sign in with Apple note: with Apple's "hide my email", the email we store is Apple's relay address. It is still an email address and still linked.

## Summary table asked for in the brief

| Data | Collected | Linked to identity | Shared with third parties | Purpose | Optional | Deletion path today |
|---|---|---|---|---|---|---|
| Name | Yes, on sign-in | Yes | No. Processors: Google Firebase, AWS. | Account, sync | Yes | Email request only |
| Email | Yes, on sign-in | Yes | No. Same processors. | Account, sync | Yes | Email request only |
| Photo link | Yes, on sign-in | Yes | No | Show the account picture | Yes | Email request only |
| User ID | Yes, on sign-in | Yes | No | Key for sync and league | Yes | Email request only |
| Progress and reading log | Yes, when signed in | Yes | No | Sync, league XP | Yes | Email request only. Reset in the app is local only, and the next sync merges the server copy back (`wire.ts:139-145`). |
| Settings | Yes, when signed in | Yes | No | Sync | Yes | Email request only |
| League name and weekly XP | Yes, on joining | Yes | Shown to up to 30 league members | League board | Yes | In the app: Leave league (`LeagueTab.tsx:168-185`, `league.mjs:353-372`) |
| First name and numbers in a share link | Not stored by us through the app | In the link itself | Sent by the user to people they choose | Invite banner | Yes. Toggle in the share sheet. | Not held by us. See Founder input on web logs. |
| Analytics events | No in the app builds today | No | Analytics provider, website only | Counting visits | n/a | n/a |
| Local data without sign-in | No | No | No | Reading stats on the device | n/a | Reset in Settings, clear storage, or uninstall |

One more behaviour to know. Signing out does not delete the server copy. It only stops sync on that device (`engine.ts:95-97`, `:125-127`).

## Firebase SDK

- Only the Firebase JavaScript SDK's app and auth modules are used (`firebase.ts:1-2`). They run inside the web view.
- Native sign-in uses `@capgo/capacitor-social-login` 9.0.1 (`app/package.json`). It shows the phone's Google account sheet and returns an ID token (`nativeSignIn.ts:35-37`). Mode is `online`, so no server auth code or refresh token is requested (`nativeSignIn.ts:15`). Scopes are `email` and `profile` only.
- `app/android/app/build.gradle` applies the Google services plugin only if `google-services.json` exists. No such file is in the repo.
- Firebase states that Firebase Authentication processes email addresses, device strings and IP addresses, keeps IP addresses "for a few weeks", keeps other data until the developer deletes the user, then removes it from live and backup systems "within 180 days", and runs "only from US data centers" (https://firebase.google.com/support/privacy, read 2026-12-06).
- The Firebase project ID is `social-data-pipeline-and-push` (`infra/polymind-api/template.yaml:11-13`). The sign-in brand name shown to users is "Polymind" (`firebase.json:8`).

## NEEDS FOUNDER INPUT

1. Who builds the account deletion flow, and by when? Nothing can be submitted to either store before it exists.
2. What is the public address of the account deletion page? Play asks for it in the form.
3. Does `polymind-beta-users` hold rows? The route stores name, email, age and gender (`index.mjs:35`, `:205-211`). No app code calls it. If rows exist, the deletion flow must cover them, and age and gender change the form answers.
4. Does the old Firestore database still hold user documents? If yes, deletion must cover it too.
5. Will analytics stay off in the Android and iOS builds? The answers above assume yes.
6. Is access logging on for CloudFront or the S3 bucket? Share links carry a first name in the query string. Logs would store it.
7. Will `android:allowBackup` stay `true` (`AndroidManifest.xml:4`)? If web view storage is included in Android backups, reading data reaches Google Drive without sign-in. This was not tested.
8. Has anyone read Google's own data disclosure page for the Firebase and Google sign-in SDKs? That page was not opened today. Check it against the "Device or other IDs" answer.
9. Are the Razorpay functions in `functions/src/index.ts` deployed? If yes, "Financial info" answers change.
