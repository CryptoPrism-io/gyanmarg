# Polymind data safety and app privacy answers

> **Update, 7 Dec 2026. This replaces any line below that says the iOS app is unbuilt or untested.**
> - The iOS app builds for the simulator with no errors and passes 23 of 23 scripted checks on an iPhone 18 Pro simulator (iOS 27.2). Results: `evidence/ios/results.json`.
> - Not checked on iPhone: the share sheet (iOS opens it only on a real tap) and reading with the network cut (the simulator cannot cut it).
> - The project is iPhone only (`TARGETED_DEVICE_FAMILY = 1`), so no iPad screenshots are needed.
> - iPhone screenshots exist at 1206 x 2622 and 1320 x 2868, with no alpha channel: `screenshots/app-store-iphone/`.
> - With sign-in off, the sign-in plugin is built without its SDKs on both platforms. The iOS build fetches no Facebook or Google package, and the Android release declares the internet permission only.
> - Still not done: an archive signed for the App Store. That needs the paid Apple Developer account.


Answers for the Google Play Data safety form and the Apple App Privacy labels. Each answer names the code that proves it. Paths are relative to the worktree root.

The version 1 part was checked against the code and the built Android release on 2026-12-06. The version 2 part is the earlier analysis of a build with sign-in. It was written the same day at commit `dcd22d2` plus uncommitted changes. Some of its line numbers have moved since. Recheck them before you use version 2.

Store definitions used here were read on 2026-12-06 from:

- Google: https://support.google.com/googleplay/android-developer/answer/10787469
- Apple: https://developer.apple.com/app-store/app-privacy-details/
- Google account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
- Apple account deletion: https://developer.apple.com/support/offering-account-deletion-in-your-app/

Those pages were not opened again for the version 1 edit.

# Part 1. Version 1 mobile app (no sign-in)

## The decision

Version 1 ships without sign-in. The mobile build leaves out the Firebase values and `VITE_POLYMIND_API_URL`. The app then hides sign-in and sync. No account is created. Nothing is sent to the Polymind API. Analytics is off.

## What was checked, and the result

| Statement | Result | Evidence |
|---|---|---|
| Sign-in is off when the Firebase values and the API address are missing | True | `isSyncConfigured` needs all five values (`app/src/sync/session.ts:25-27`). In `app/.env.mobile.local` all seven Firebase and API lines are commented out with `#v2`. Only the key names were read, not the values. |
| The built app holds no Firebase key and no API address | True for the Android and iOS asset folders | A search of `app/android/app/src/main/assets/public` and `app/ios/App/App/public` for `AIza`, `firebaseapp.com` and `lambda-url` found nothing. Both were built on 2026-12-06. |
| The sync code never starts | True | `resumeSync` returns at once (`session.ts:66`). The account button returns nothing (`app/src/app/nav/Account.tsx:39`). The Settings account card and Sync rows show only when `account.available` is true (`app/src/screens/Settings.tsx:117`, `app/src/sync/useAccount.ts:93`). Measured: "sign-in is hidden in the v1 build" (`docs/store/evidence/android/results.json`). |
| Nothing is sent to the Polymind API | True | The only two calls are in `app/src/sync/api.ts:12` and `app/src/league/api.ts:25`. Both sit behind the sync engine, which never loads. |
| The weekly league is hidden | Not fully true | The league makes no network call (`app/src/league/session.ts:44`, `:66`). But the League tab is still listed on the You page (`app/src/screens/You.tsx:33`). It shows the line "Leagues need sign-in, which this copy of Polymind does not have." (`app/src/league/LeagueTab.tsx:374`). |
| Analytics is off | True | `VITE_ANALYTICS` is not a key in `app/.env.mobile.local`. With it unset, `send` returns before anything loads (`app/src/lib/analytics.ts:22`, `:81`). |
| The source manifest asks for INTERNET only | True for the source. Not true for the built app. | Source: `app/android/app/src/main/AndroidManifest.xml:41`. The merged release manifest has more. See open item 1. |

## What still leaves the phone in version 1

| # | What | When | Goes to | Evidence |
|---|---|---|---|---|
| 1 | A share link. It can hold the reader's first name and numbers: streak days, lessons read, hours read, a module ID and a lesson ID. | Only when the reader shares | The app or person the reader picks. Then the Polymind website, when someone opens the link. | `app/src/share/invite.ts:61-83`, `app/src/share/meta.ts:61-86`, `app/src/share/ShareSheet.tsx:154`, `:226` |
| 2 | A share image | Only when the reader shares or saves | The phone's share sheet. Never to Polymind. | `app/src/native/shims.ts:18-33`, `app/src/lib/saveFile.ts:7-13`. Measured: share opened the phone's share sheet. |
| 3 | A backup file with progress and settings | Only when the reader taps Export backup | The phone's share sheet. The reader picks where it goes. | `app/src/screens/settings/Data.tsx:124-130`, `saveFile.ts:7-13` |
| 4 | WhatsApp and Facebook share buttons | Only when the reader taps one | The system browser opens `wa.me` or `facebook.com` with the share text and link | `ShareSheet.tsx:263`, `:268`, `app/src/native/setup.ts:27-33` |
| 5 | Android's own backup of app data | Decided by the phone's backup setting | The reader's own Google account | `android:allowBackup="true"` (`AndroidManifest.xml:4`). No backup rules file is set. |
| 6 | Lesson text passed to the phone's speech engine | Reader uses Listen | The speech engine on the phone | `shims.ts:38-41`, `:73`. Some system voices may work online. That is a guess about phones, not a code fact. |
| 7 | An outside link | Reader taps one | The system browser | `setup.ts:15-26`. Measured in `results.json`. |
| 8 | Connections to three Google hosts at start-up, with no app data in them | Every time the app opens with a network | `firebaseinstalls.googleapis.com`, `firestore.googleapis.com`, `identitytoolkit.googleapis.com` | `app/index.html:139-141`. The same lines are in the built file (`app/android/app/src/main/assets/public/index.html:139-141`). See open item 2. |

Notes on row 1.

- With sign-in off, a share link cannot carry a league rank or tier. Those come only from the league share, which starts in the League tab (`meta.ts:78-79`, `LeagueTab.tsx:208`).
- The first name is the one the reader types in the app. "Show my name" is on by default (`app/src/state/migrate.ts:176`). The switch is in the share sheet (`ShareSheet.tsx:404-410`).
- The link points at the live website (`invite.ts:12`, `app/scripts/site.json`). When the person who got the link opens it, the website receives the first name in the address. If the website has analytics or access logs on, they can keep it.

Notes on row 5.

- The app keeps a second copy of progress and settings in Capacitor Preferences (`app/src/native/storage.ts:14-20`). It is restored if the web storage is emptied (`storage.ts:23-33`). Measured: "progress comes back after the web storage is emptied".
- From general knowledge, Android's backup includes shared preferences, which is where Capacitor Preferences stores data. This was not tested.

## Third-party code that is in the app but does not run

| Code | In the build? | Does it run with sign-in off? | Evidence |
|---|---|---|---|
| Firebase JavaScript SDK (`firebase/app`, `firebase/auth`) | Yes, as separate script files in the app's assets (for example `assets/engine-*.js`) | No. It is loaded only by the sync engine (`app/src/sync/firebase.ts:1-2`, `session.ts:53-57`), and every caller is behind `isSyncConfigured`. | `session.ts:66`, `league/session.ts:44`, `Account.tsx:39`, `Settings.tsx:117` |
| `@capgo/capacitor-social-login` 9.0.1, JavaScript side | Yes (`assets/nativeSignIn-*.js`) | No. It is imported only from `firebase.ts:33` and `:45`. | `app/src/sync/nativeSignIn.ts:5`, `:14` |
| Same plugin, Android native side | Yes (`app/android/app/capacitor.build.gradle`) | Its providers start only when the app calls `SocialLogin.initialize`. Version 1 never calls it. The plugin has no `load` method on Android. | `node_modules/@capgo/capacitor-social-login/android/src/main/java/.../SocialLoginPlugin.java:160-161` |
| Facebook SDK for Android (`facebook-login` 18.1.3), pulled in by that plugin | Yes | Its start-up provider is removed by the plugin's manifest, and it is not in the merged release manifest. So it should not start by itself. This was read from the manifests. It was not measured on the network. | `node_modules/@capgo/capacitor-social-login/android/build.gradle:113`, plugin `AndroidManifest.xml` (`FacebookInitProvider`, `tools:node="remove"`) |
| Google Play services auth and Credential Manager, pulled in by that plugin | Yes | Not called in version 1. Not measured on the network. | plugin `build.gradle:102-104` |
| Facebook SDK for iOS and Google Sign-In for iOS, pulled in by that plugin | Yes, in the iOS project | On load the iOS plugin only adds two listeners for opened links. Providers start only on `initialize`. The iOS app has not been built or run. | `node_modules/@capgo/capacitor-social-login/Package.swift:15-17`, `ios/Sources/SocialLoginPlugin/SocialLoginPlugin.swift:146-165` |

There is also a test hook. A build without sign-in reads `window.__polymindLeagueTest` (`app/src/league/session.ts:27`, `app/src/sync/useAccount.ts:51`). It makes no network call. Nothing sets it in the app. It is listed here so nobody is surprised by it.

## Open items for version 1

### Open item 1. The built Android release declares the advertising ID permission

This blocks an honest "does not use advertising ID" declaration on Play.

The source manifest has INTERNET only. The merged release manifest was built on 2026-12-06 at `app/android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml`. It also declares:

- `com.google.android.gms.permission.AD_ID` (line 37)
- `android.permission.ACCESS_ADSERVICES_ATTRIBUTION`, `ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_CUSTOM_AUDIENCE`, `ACCESS_ADSERVICES_TOPICS` (lines 38-41)
- `com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE` (line 48)
- `android.permission.USE_CREDENTIALS`, `USE_BIOMETRIC`, `USE_FINGERPRINT` (lines 34-36)
- a `<queries>` entry for the Facebook app, `com.facebook.katana` (line 20), and Facebook activities and receivers

The plugin's own README names the cause and the error Play returns: "This release includes the com.google.android.gms.permission.AD_ID permission but your declaration on Play Console says your app doesn't use advertising ID." Root cause: "The Facebook SDK includes `AD_ID` and other advertising-related permissions." (`node_modules/@capgo/capacitor-social-login/README.md:1005-1013`).

The README's fix is to set `plugins.SocialLogin.providers.facebook` to `false` in `app/capacitor.config.ts` and run `npx cap sync` (`README.md:1015-1031`). The config has no such entry today. This is a code change. It was not made here. After it, rebuild and read the merged manifest again.

A cleaner choice for version 1 is to leave the social-login plugin out of the mobile build. Then the Google and Facebook code goes away on both platforms. That is a build decision for the founder.

Which lines come from which library was not traced. The biometric and credentials lines may stay after the Facebook fix.

### Open item 2. Start-up connection hints to Google hosts

`app/index.html:139-141` tells the web view to open connections to two Firebase hosts and to look up a third. The lines are in the built Android and iOS files. No app data is in these connections. But Google's servers can see the phone's IP address each time the app opens with a network. Whether the Android web view acts on these hints was not measured.

For a claim of "the app contacts no server", remove the three lines from the mobile build. This is a code change. It was not made here. Until then, do not write "the app makes no network connections" anywhere. The answers below do not depend on that sentence, because a bare connection carries none of the data types the forms ask about. That reading of the forms is a judgment.

### Open item 3. The League tab is still shown

See the table above. It is not a data issue. It is a review risk. Hide the tab in the mobile build or accept the line.

### Open item 4. The in-app Privacy and Terms pages describe sign-in

`app/src/screens/PrivacyPolicy.tsx:57-84` and `app/src/screens/TermsOfService.tsx:48`, `:65-78` describe sign-in, sync and the League. The store form, the store link and the in-app page should say the same thing. See `privacy-policy-draft.md`.

## Google Play Data safety form, version 1

These answers hold once open item 1 is closed.

| Question | Answer | Why |
|---|---|---|
| Does your app collect or share any of the required user data types? | No | No account, no sync, no analytics, no ads. Rows 1 to 7 of the table above are started by the reader or done by the phone itself. |
| Is all of the user data collected by your app encrypted in transit? | Not asked when the answer above is No | |
| Which account creation methods does your app support? (The wording of this question is from memory.) | The app does not let users create an account | `session.ts:25-27` |
| Do you provide a way for users to request that their data is deleted? | Not applicable. We hold no user data from the app. | Reset is on the phone (`Data.tsx:168-193`). |
| Delete account URL | Not needed in version 1 | |

Data types: none collected, none shared.

Three judgment calls sit behind "No". Each is from the form's definitions as read earlier, not from a fresh reading.

1. Share links. The reader sends them. Play treats a transfer the user starts as not "sharing". The first name then reaches the Polymind website when the link is opened by someone else. If the website keeps it in logs or analytics, the careful answer is to declare "Personal info: Name", collected, optional, purpose App functionality. NEEDS FOUNDER INPUT: Is access logging or analytics on for the website, and does it keep the query string of share links?
2. Android backup. The phone's system does it, to the reader's own Google account. We do not receive it. From general knowledge, Play does not count this as collection by the developer. If you want no doubt, set `android:allowBackup` to `false`. Then a reader who changes phones loses progress unless they export a backup.
3. Dormant SDKs. Play asks you to count data that SDKs in the app collect. The Facebook and Google code is in the app but is never started (see the table above). That was read from code and manifests, not measured on the network. Removing the code removes the question.

## Apple App Privacy labels, version 1

The iOS app has not been built or run. These answers come from the shared web code and the iOS project files.

- Tracking: No. There is no ad SDK in use and no data broker.
- Data collection: "Data Not Collected". Apple counts data as collected when it is sent off the device and kept longer than the request needs. Version 1 sends none to us.

Before you rely on that label:

1. Build an archive in Xcode and make its privacy report. The Facebook and Google Sign-In packages are linked into the iOS app (`node_modules/@capgo/capacitor-social-login/Package.swift:15-17`). Each ships its own privacy file. Check that the report lists no collected data and no tracking domains for code that never runs. What those files contain was not read. NEEDS FOUNDER INPUT: What does the Xcode privacy report show for the first archive?
2. The same share-link question as on Play applies.
3. The app's own `Info.plist` already sets `ITSAppUsesNonExemptEncryption` to false (`app/ios/App/App/Info.plist:23-24`).

## Summary table, version 1

| Data | Sent to us by the app | Leaves the phone another way | Deletion |
|---|---|---|---|
| Progress, reading log, badges, settings | No | Android backup, if the phone has it on. Export backup, if the reader uses it. | Reset in Settings, clear app storage, or uninstall |
| Name typed in the app | No | On share images and in share links, when the reader shares with "Show my name" on | Same |
| Email, account ID, photo | Not collected. There is no sign-in. | No | Not applicable |
| League name and weekly XP | Not collected. There is no league. | No | Not applicable |
| Analytics events | No | No | Not applicable |
| Advertising ID | Not read by any code we call | The built app declares the permission today. See open item 1. | Not applicable |

## NEEDS FOUNDER INPUT, version 1

1. Will you remove the Facebook SDK from the Android build (open item 1), or leave the whole sign-in plugin out of version 1? The Play advertising ID declaration depends on it.
2. Will the three connection hints in `app/index.html:139-141` be removed from the mobile build?
3. Will `android:allowBackup` stay `true` (`AndroidManifest.xml:4`)? If yes, the policy keeps its backup sentence.
4. Is access logging or analytics on for the website, and does it keep the query string of share links? Share links carry a first name.
5. Will analytics stay off in the Android and iOS builds? The answers above assume yes.
6. Hide the League tab in version 1, or keep it with its one line?
7. What does the Xcode privacy report show for the first iOS archive?

# Part 2. Version 2: when sign-in is turned on

Everything below applies only to a build with the Firebase values and the API address set. None of it applies to version 1. It is the earlier analysis, kept whole. Line numbers were recorded before later edits. Known moves are fixed below. Recheck the rest.

## Blockers for version 2

### Blocker 1. No account deletion path exists

With sign-in on, the app lets a user create an account. Neither the app nor the API can delete that account.

Evidence:

- The API routes for the user record are GET, POST and PATCH on `/users/me`. There is no DELETE (`infra/polymind-api/src/index.mjs:11-16`, `:169-203`).
- The server's role may only read and write the users table. It has no delete permission (`infra/polymind-api/template.yaml:119-122`: `dynamodb:GetItem`, `dynamodb:PutItem`).
- The only delete route is `DELETE /leagues/me`. It removes league items only (`index.mjs:222-225`, `infra/polymind-api/src/league.mjs:353-372`).
- In the app, the signed-in rows are Sync now, Your league and Sign out (`app/src/screens/settings/Data.tsx:94-100`, `app/src/app/nav/Account.tsx:100-114`).
- "Reset progress" clears the two local stores on the device only (`Data.tsx:168-193`).
- Nothing calls Firebase's delete-user function. A search of `app/src` for `deleteUser`, `deleteAccount` and `reauthenticate` found nothing.
- The policy offers email only (`app/src/screens/PrivacyPolicy.tsx:126-131`).

Why it blocks:

- Google says an app that lets users create an account must "provide users with an in-app path to delete their app accounts and associated data", and must also give a web link where users can ask for deletion.
- Apple says such apps "must also let people initiate deletion of their account within the app", and that apps "should not require people to make a phone call, send an email, use a chat support flow". Email-only fails.
- Apple also says apps with Sign in with Apple "should use the Sign in with Apple REST API to revoke user tokens" on deletion.

What has to exist before a version with sign-in is submitted:

1. A `DELETE /users/me` route that removes the user record and the league items, plus the IAM permission for it.
2. A "Delete account" row in Settings, Your data. It calls the route, deletes the Firebase user, signs out and clears local data.
3. For Sign in with Apple, token revocation as part of the same flow.
4. A public web page that explains deletion and lets a user ask for it without the app. Its link goes in the Play Data safety form.
5. A decision on old records in `polymind-beta-users` (see Founder input).

### Blocker 2. Sync and league calls fail from inside the app

This is a function bug, not a policy rule. It matters because reviewers will test sign-in.

Measured on 2026-12-06 with a CORS preflight to the live API:

| Origin sent | `Access-Control-Allow-Origin` returned |
|---|---|
| `https://d38xyhaonwcjz3.cloudfront.net` | Yes |
| `https://localhost` (Capacitor's default Android origin) | None |
| `capacitor://localhost` (Capacitor's default iOS origin) | None |

The allow list is in `infra/polymind-api/template.yaml:14-16`. It has the website and `http://localhost:5173` only. `app/capacitor.config.ts` sets no custom hostname. The Android test run confirms the app's origin is `https://localhost` (`docs/store/evidence/android/results.json`, first result). So the web view will block `fetch` to `/users/me` and `/leagues/me` (`app/src/sync/api.ts:12`, `app/src/league/api.ts:25`). Sign-in itself may succeed. Sync and the league will then show an error.

Fix: add the two app origins to `AllowedOrigins` and redeploy the stack. The iOS origin is from general knowledge. Confirm it in the web view's console before you change the stack.

## Data map, version 2

Every place where data leaves the device with sign-in on.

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
| 11 | First name and numbers (streak days, lessons, hours, rank, tier, module ID, lesson ID) inside a link | User shares something | Whoever the user sends it to. The website when the link is opened. | `app/src/share/invite.ts:61-83`, `app/src/share/ShareSheet.tsx:154`, `:226` |
| 12 | Share image | User shares something | The app the user picks. Never to Polymind. | `ShareSheet.tsx:45-47`, `:226` |
| 13 | Page paths and events | Only if the build sets `VITE_ANALYTICS` | Plausible or GoatCounter | `app/src/lib/analytics.ts:22`, `:80-95` |
| 14 | Request for the profile picture | Signed-in user opens a screen that shows it | Google's image servers | `app/src/app/nav/Account.tsx:83`, `Data.tsx:35` |

Rows 5 to 8 of the version 1 table apply here too.

Data that never leaves the device without sign-in: everything in rows 3 to 9. Sync starts only when a user is signed in (`engine.ts:40`, `:95-98`). The sync code does not even load on a device that never signed in (`app/src/sync/session.ts:65-80`).

Not present in the app:

- Ads. No ad package in `app/package.json`. But see version 1 open item 1 on the advertising ID permission.
- Payments. Same file.
- Push notifications. Same file. The manifest has no notification permission.
- Location, contacts, camera, microphone, photos, files. Neither the source manifest nor the merged release manifest asks for them.
- Crash reporting. No such package in `app/package.json`.
- Firebase Analytics, Crashlytics or Firestore. The app imports `firebase/app` and `firebase/auth` only (`app/src/sync/firebase.ts:1-2`, `nativeSignIn.ts:6`).

If analytics is turned on in the app build, add the rows marked "if analytics is on".

## Google Play Data safety form, version 2

### Top questions

| Question | Answer | Why |
|---|---|---|
| Does your app collect or share any of the required user data types? | Yes | Rows 1 to 9 of the data map |
| Is all of the user data collected by your app encrypted in transit? | Yes | The API is an HTTPS Lambda URL (`infra/polymind-api/README.md:8`). Firebase uses HTTPS. The policy states HTTPS (`PrivacyPolicy.tsx:138`). |
| Which account creation methods does your app support? (The wording of this question is from memory and was not checked.) | OAuth (Google. Also Apple on iOS only.) | `nativeSignIn.ts:8` |
| Do you provide a way for users to request that their data is deleted? | Today the honest answer is "by email only". This fails the policy. See Blocker 1. After the fix: Yes, with the account deletion web link. | `PrivacyPolicy.tsx:126-131` |
| Delete account URL | NEEDS FOUNDER INPUT, version 2. No page exists. | |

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
| Device or other IDs | No | No | | | | No code we call reads an advertising ID or device ID. NEEDS FOUNDER INPUT, version 2: confirm against Google's SDK disclosure for Firebase Authentication and Google sign-in before you submit. |
| Location, Financial info, Health and fitness, Messages, Audio, Files and docs, Calendar, Contacts, Web browsing | No | No | | | | Not requested anywhere. |

All collected types are optional. A user who never signs in sends none of them (`session.ts:65-80`).

If analytics is on in the app build, add: App activity: App interactions, collected, not shared, purpose Analytics. Events hold lesson IDs, module IDs, reading mode and share kind, with no user ID (`Reader.tsx:124`, `progress.ts:46`, `ShareSheet.tsx:240`).

Note on the league. Other league members see the display name and weekly XP. On Play this is the user's own choice after a clear screen, so it falls under the "user-initiated action" exemption from sharing. It still needs to be in the privacy policy, and it is (`PrivacyPolicy.tsx:72-84`).

Note on invite links. The first name in a share link is sent by the user to people the user picks. That is also user-initiated. The name is on by default (`app/src/state/migrate.ts:176`), so the share sheet switch (`ShareSheet.tsx:404-410`) is the disclosure. Make sure it is visible before the first share.

## Apple App Privacy labels, version 2

Apple's test for "collect" is data sent off the device and kept longer than the request needs. "Linked" means tied to the user's identity, for example through an account. "Tracking" means joining it with other companies' data for ads, or giving it to a data broker.

### Tracking

"Data used to track you": None. There is no ad SDK in use and no data broker. Answer "No" to tracking.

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

## Summary table, version 2

| Data | Collected | Linked to identity | Shared with third parties | Purpose | Optional | Deletion path today |
|---|---|---|---|---|---|---|
| Name | Yes, on sign-in | Yes | No. Processors: Google Firebase, AWS. | Account, sync | Yes | Email request only |
| Email | Yes, on sign-in | Yes | No. Same processors. | Account, sync | Yes | Email request only |
| Photo link | Yes, on sign-in | Yes | No | Show the account picture | Yes | Email request only |
| User ID | Yes, on sign-in | Yes | No | Key for sync and league | Yes | Email request only |
| Progress and reading log | Yes, when signed in | Yes | No | Sync, league XP | Yes | Email request only. Reset in the app is local only, and the next sync merges the server copy back (`wire.ts:139-145`). |
| Settings | Yes, when signed in | Yes | No | Sync | Yes | Email request only |
| League name and weekly XP | Yes, on joining | Yes | Shown to up to 30 league members | League board | Yes | In the app: Leave league (`LeagueTab.tsx:168-185`, `league.mjs:353-372`) |
| First name and numbers in a share link | Not stored by us through the app | In the link itself | Sent by the user to people they choose | Invite banner | Yes. Switch in the share sheet. | Not held by us. See Founder input on web logs. |
| Analytics events | No in the app builds today | No | Analytics provider, website only | Counting visits | n/a | n/a |
| Local data without sign-in | No | No | No | Reading stats on the device | n/a | Reset in Settings, clear storage, or uninstall |

One more behaviour to know. Signing out does not delete the server copy. It only stops sync on that device (`engine.ts:95-97`, `:125-127`).

## Firebase SDK, version 2

- Only the Firebase JavaScript SDK's app and auth modules are used (`firebase.ts:1-2`). They run inside the web view.
- Native sign-in uses `@capgo/capacitor-social-login` 9.0.1 (`app/package.json`). It shows the phone's Google account sheet and returns an ID token (`nativeSignIn.ts:35-37`). Mode is `online`, so no server auth code or refresh token is requested (`nativeSignIn.ts:15`). Scopes are `email` and `profile` only.
- `app/android/app/build.gradle:62-69` applies the Google services plugin only if `google-services.json` exists. No such file is in the repo.
- Firebase states that Firebase Authentication processes email addresses, device strings and IP addresses, keeps IP addresses "for a few weeks", keeps other data until the developer deletes the user, then removes it from live and backup systems "within 180 days", and runs "only from US data centers" (https://firebase.google.com/support/privacy, read 2026-12-06).
- The Firebase project ID is `social-data-pipeline-and-push` (`infra/polymind-api/template.yaml:11-13`). The sign-in brand name shown to users is "Polymind" (`firebase.json:8`).

## NEEDS FOUNDER INPUT, version 2 only

1. Who builds the account deletion flow, and by when? No version with sign-in can be submitted to either store before it exists.
2. What is the public address of the account deletion page? Play asks for it in the form.
3. Does `polymind-beta-users` hold rows? The route stores name, email, age and gender (`index.mjs:35`, `:205-211`). No app code calls it. If rows exist, the deletion flow must cover them, and age and gender change the form answers.
4. Does the old Firestore database still hold user documents? If yes, deletion must cover it too.
5. Has anyone read Google's own data disclosure page for the Firebase and Google sign-in SDKs? That page was not opened. Check it against the "Device or other IDs" answer.
6. Are the Razorpay functions in `functions/src/index.ts` deployed? If yes, "Financial info" answers change.

Items 3, 4 and 6 are about old server data. They do not change the version 1 app's form answers. They still matter for the company's privacy policy. See `privacy-policy-draft.md`.
