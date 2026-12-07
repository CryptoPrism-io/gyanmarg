# Google Play submission checklist for Polymind

> **Company identifiers, confirmed by the founder on 7 Dec 2026.** Legal name: TRINETRY INFOTECH PRIVATE LIMITED. CIN: U62099PN2025PTC247965. **D-U-N-S number: 771801663.** Both stores: organization (company) account. Any line below that asks whether a D-U-N-S number exists, or personal versus organization, is answered by this note.


From account creation to release. Package name `com.trinetry.polymind` (`app/capacitor.config.ts:4`, `app/android/app/build.gradle:19`). Version 0.1.0, version code 1 (`build.gradle:21-22`). Paths are relative to the worktree root.

Store rules below were read on the official Google pages on 2026-12-06. Each rule has its link. Rules change. Read the page again on the day you submit.

## Version 1 is a release without sign-in

Version 1 has no account, no sync and no league. So the main path below has no Firebase console work, no OAuth clients, no account deletion and no API change. All of that is in "Version 2: when sign-in is turned on" at the end.

## Stop first: open items for version 1

Details and evidence are in `data-safety.md`, Part 1.

1. The built release declares the advertising ID permission. The merged release manifest has `com.google.android.gms.permission.AD_ID` and four `ACCESS_ADSERVICES_*` permissions. They come in with the Facebook SDK that the unused sign-in plugin pulls in. Play rejects a release that has this permission when the console says the app does not use an advertising ID. Fix the build first (step 28).
2. No public privacy policy page with the app text. See `privacy-policy-draft.md`.
3. The upload keystore has one copy. It is at `~/.config/polymind-keys/` (`upload.jks` and `keystore.properties`). The owner must back it up (step 7).

Smaller items that do not block the upload: the start-up connection hints to Google hosts (`app/index.html:139-141`), the League tab that still shows on the You page, and the in-app Privacy and Terms pages that still describe sign-in.

You can do sections A and B, and steps 12 to 17, while these are fixed.

## A. Developer account

1. Decide the account type: personal or organization.
   NEEDS FOUNDER INPUT: Which type? The publisher is Trinetry Infotech Pvt Ltd, which points to an organization account. Google's page says personal accounts must complete app testing and device verification before publishing. So an organization account may skip the 14-day test in section E. Confirm this on Google's "Choose a developer account type" page, which was not opened.
2. Create the account at Play Console. The fee is a one-time US$25. Prepaid cards are not accepted. You must be 18 or older. (https://support.google.com/googleplay/android-developer/answer/6112435)
3. Complete identity verification. Google may ask for a government ID and a card in your legal name. (same page)
   NEEDS FOUNDER INPUT: Does Trinetry Infotech have a D-U-N-S number? Google's page read on 2026-12-06 does not mention it. From general knowledge, Google asks organization accounts for one. Apple requires one for organizations, so you need it either way.
4. Personal accounts only: verify an Android device with the Play Console mobile app. (same page)
5. Set the public developer name, contact email and website.
   NEEDS FOUNDER INPUT: Which email and website should the store show? The repo has `yogesh.sahu@trinetryinfotech.com` (`firebase.json:9`). The site has no own domain yet (`app/scripts/site.json`).

## B. Signing

6. The upload keystore already exists at `~/.config/polymind-keys/upload.jks`. The build reads `storeFile`, `storePassword`, `keyAlias` and `keyPassword` from `~/.config/polymind-keys/keystore.properties`, or from the path in the env var `POLYMIND_KEYSTORE_PROPERTIES` (`app/android/app/build.gradle:10-13`, `:30-38`). Without that file a release build is left unsigned.
7. Back up the keystore file and its passwords in two safe places. This is the owner's job. If Play App Signing is on, a lost upload key can be reset by Google. A lost key without Play App Signing cannot.
   NEEDS FOUNDER INPUT: Where are the two backups of `~/.config/polymind-keys/`, and who else can reach them?
8. The upload key SHA-1 is `C3:D1:AC:51:01:03:8B:65:03:D1:87:83:4F:4D:1D:A3:80:EB:95:18`. Version 1 does not need it anywhere. Keep it for version 2.
9. When you upload the first bundle (step 33), accept Play App Signing. Google then holds the app signing key and re-signs every release.

## C. Create the app and fill the store listing

10. Play Console, Create app. Name `Polymind`. Default language. App, not game. Free.
    Note: an app set to free cannot be changed to paid later. This is from general knowledge.
11. Main store listing. Paste from `listing.md`. Limits: app name 30 characters, short description 80, full description 4,000. (https://support.google.com/googleplay/android-developer/answer/9859152)
12. Upload graphics. Sizes as published on 2026-12-06 at https://support.google.com/googleplay/android-developer/answer/9866151 :

| Asset | Requirement |
|---|---|
| App icon | 512 x 512 px, 32-bit PNG with alpha, up to 1024 KB |
| Feature graphic | 1024 x 500 px, JPEG or 24-bit PNG without alpha |
| Phone screenshots | 2 to 8. JPEG or 24-bit PNG without alpha. Each side 320 to 3,840 px. 9:16 portrait or 16:9 landscape. The long side at most 2.3 times the short side. Up to 8 MB each. |
| 7-inch tablet, 10-inch tablet, Chromebook screenshots | Optional. 4 to 8 each. 1,080 to 7,680 px per side. 16:9 or 9:16. |

    The page gives two different upper limits (3,840 and 7,680 px). A 1080 x 1920 screenshot fits every rule on it. The 1024 x 1024 source icon is at `app/resources/icon-only.png`. Scale it to 512 x 512.
13. Take screenshots from the real Android build, not from the website. Suggested screens: Library, a module's contents, a lesson in Reels, a lesson in Book pages, the Aa sheet, the You page. Do not show the League tab or any sign-in screen. The test run left emulator screenshots in `docs/store/evidence/android/`. Check their size and content against the table before you reuse any.
    NEEDS FOUNDER INPUT: Who makes the feature graphic and the store screenshots?
14. Set the category. Suggestion in `listing.md`: Education.
15. Add contact details: email is required.

## D. App content declarations

All under Play Console, Policy, App content. Answers come from `data-safety.md`, Part 1, and `listing.md`.

16. Privacy policy: paste the public link. It must work, must not be a PDF, and should name the app or the developer.
    NEEDS FOUNDER INPUT: What is the link? `https://d38xyhaonwcjz3.cloudfront.net/privacy` returns HTTP 200, but its raw HTML has no policy text. The text appears only after the script runs. A static page is safer.
17. App access: choose "All functionality is available without special access". There is no sign-in in version 1.
18. Ads: No.
19. Content rating: fill the IARC questionnaire. Use the facts table in `listing.md`. Users do not see each other in version 1. Answer the questions about lesson themes only after the content review listed there.
20. Target audience and content: pick the age groups.
    NEEDS FOUNDER INPUT: Which age groups? See `listing.md`.
21. Data safety: enter the version 1 answers from `data-safety.md`. The app collects no data and shares no data. There is no account, so no account deletion link is asked for.
22. Government apps, financial features, health: answer No to government and financial features. Health depends on the lesson review in `listing.md`.
23. News app: No.
24. Advertising ID: declare that the app does not use it. Do this only after step 28 shows the permission is gone from the merged manifest.

## E. Build and test

25. Check the target API level. New apps must target Android 16 (API level 36) or higher since 31 August 2026. (https://support.google.com/googleplay/android-developer/answer/11926878) The project targets 37 and needs Android 8 (API 26) or later (`app/android/variables.gradle`). This passes.
26. Check `app/.env.mobile.local`. For version 1 the seven `VITE_FIREBASE_*` and `VITE_POLYMIND_API_URL` lines must be absent or commented out, and `VITE_ANALYTICS` must be absent. They are commented out today.
27. Build the signed release bundle. Set `JAVA_HOME` to a JDK 21 and `ANDROID_HOME` to the Android SDK first.
    `cd app && npm run build:mobile && cd android && ./gradlew bundleRelease`
    The output is `app/android/app/build/outputs/bundle/release/app-release.aab`. Do not run it while another process owns `app/dist`. Play requires the bundle format for new apps. That is from general knowledge.
28. Read the merged manifest of that build: `app/android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml`. It must not contain `com.google.android.gms.permission.AD_ID`. Today it does. The plugin's README gives the fix: set `plugins.SocialLogin.providers.facebook` to `false` in `app/capacitor.config.ts`, run `npx cap sync`, and rebuild (`app/node_modules/@capgo/capacitor-social-login/README.md:1005-1031`). The other choice is to leave the sign-in plugin out of the version 1 build.
    NEEDS FOUNDER INPUT: Which of the two?
29. Every upload needs a higher `versionCode` (`app/android/app/build.gradle:21`). It is 1 today.
30. Already checked on an Android emulator, in `docs/store/evidence/android/results.json`: cold start, all nine reading modes, Listen, search, the Back button, a setting kept across a restart, the Night palette, reading with the network cut, progress restored from native storage, share sheet, outside link.
31. Install the release build on a real phone. Test what the emulator run did not: Export backup, Import backup, saving a share image, the Privacy and Terms links in Settings (`app/src/screens/Settings.tsx:123-124`), and Listen with the phone's own voices.
32. Check that no sign-in button shows anywhere: the top bar, Settings, and the You page.
33. Internal testing track: upload the bundle, add your own email, install from the Play link.
34. Closed testing. Personal accounts created after 13 November 2023 must do this before production. The rule: "at least 12 testers must be opted in to your closed test when you apply for production access", and they "must have been opted in continuously for the preceding 14 days". A tester who leaves and rejoins starts again. (https://support.google.com/googleplay/android-developer/answer/14151465)
    a. Create a closed testing track and upload the bundle.
    b. Add at least 12 testers by email list or Google Group. Recruit more than 12, because some will drop out.
    c. Send each tester the opt-in link. Each must accept and install.
    d. Keep them opted in for 14 days in a row. Ship at least one update in that time and collect their feedback. Google asks about this in the application.
    NEEDS FOUNDER INPUT: Who are the 12 or more testers? They need Google accounts and Android phones.
35. Apply for production access. Play Console, Dashboard, apply for production. Fill three parts: about your closed test, about your app, about your production readiness. Click Apply at the end. (same page as step 34)
36. Wait for Google's answer on production access.

## F. Release

37. Close the three open items at the top.
38. Pre-launch report: read it in Play Console after the closed test upload. Fix crashes it finds.
39. Production track: create a release, upload the bundle or promote the tested one, write release notes.
40. Choose countries.
    NEEDS FOUNDER INPUT: Which countries? Lessons are in English. The policy is written under Indian law.
41. Start with a staged rollout, for example 20 percent. Send for review.
42. After approval, watch Play Console for crashes and policy emails. Raise the rollout to 100 percent.
43. Make the in-app Privacy page match the published policy (`app/src/screens/PrivacyPolicy.tsx`). Today it describes sign-in and the League.

## Founder questions for version 1 in this file

1. Personal or organization account?
2. Is there a D-U-N-S number for Trinetry Infotech?
3. Which public email and website on the store page?
4. Where are the two backups of the upload keystore?
5. Who makes the feature graphic and screenshots?
6. What is the public privacy policy link?
7. Which target age groups?
8. Remove the Facebook SDK by config, or leave the sign-in plugin out of version 1?
9. Who are the closed test testers?
10. Which countries?

## Version 2: when sign-in is turned on

None of this is needed for version 1. Do all of it before you ship a build with the Firebase values and `VITE_POLYMIND_API_URL` set. Steps are numbered V1 to V15.

### Blockers for version 2

Details and evidence are in `data-safety.md`, Part 2.

1. Account deletion. With sign-in on, the app lets users create an account. Neither the app nor the API can delete one today. Google requires an in-app path and a web link. (https://support.google.com/googleplay/android-developer/answer/13327111) This blocks any release with sign-in. It does not block version 1.
2. API CORS. Sync and league calls are blocked from the app's web view. Measured on 2026-12-06.

### Firebase and Google Cloud console for native Google sign-in

The app asks the phone for a Google ID token, then signs in to Firebase with it (`app/src/sync/nativeSignIn.ts:35-37`). Three things must match: the package name, the SHA-1 of the key that signed the installed build, and the web client ID.

The Firebase project is `social-data-pipeline-and-push` (`infra/polymind-api/template.yaml:11-13`). The API accepts tokens for that project only (`infra/polymind-api/src/index.mjs:70-71`). Do not create a new project.

V1. Firebase console, Authentication, Sign-in method: confirm Google is enabled. (https://firebase.google.com/docs/auth/android/google-signin)
V2. Firebase console, Project settings, General, Your apps: add an Android app with package name `com.trinetry.polymind`.
V3. In that Android app, under "SHA certificate fingerprints", add the upload key SHA-1 from step 8. (same Firebase page)
V4. Add the debug keystore SHA-1 too, if you test debug builds on a phone.
V5. Open Play Console, App integrity, App signing. Copy the "App signing key certificate" SHA-1 and add it as well. Store builds are signed with this key, not your upload key. The sign-in plugin's README says this is "required for Play Store builds even if your upload key SHA-1 is already registered" (`app/node_modules/@capgo/capacitor-social-login/README.md:559`).
V6. Open Google Cloud console, APIs and Services, Credentials, for the same project. Check there is an OAuth client of type Android for `com.trinetry.polymind` with each SHA-1. Adding fingerprints in Firebase normally creates these. If one is missing, create it by hand. (https://console.cloud.google.com/apis/credentials)
V7. On the same Credentials page, find the client of type "Web application". Copy its client ID.
V8. Put it in `app/.env.mobile.local` as `VITE_GOOGLE_WEB_CLIENT_ID=<web client id>` (`app/.env.example`, "Capacitor app only" block). Use the Web client ID, not the Android one. The app refuses Google sign-in if this value is empty (`nativeSignIn.ts:23`). The key is already present in `app/.env.mobile.local`. Check its value is the Web client.
V9. Uncomment the `#v2` lines in `app/.env.mobile.local` so the Firebase values and `VITE_POLYMIND_API_URL` are set.
V10. Check the OAuth consent screen: app name "Polymind", support email, and publishing status "In production". A consent screen in "Testing" only lets listed test users sign in. That last point is from general knowledge.
V11. You do not need `google-services.json` for this sign-in. The app starts Firebase from `VITE_FIREBASE_*` values (`app/src/sync/firebase.ts:13-20`). `build.gradle:62-69` applies the Google services plugin only if that file exists.

### API, deletion and store forms

V12. Add the app's web view origin to the API's `AllowedOrigins` and redeploy (`infra/polymind-api/template.yaml:14-16`). The Android origin is `https://localhost` (`docs/store/evidence/android/results.json`, first result).
V13. Build account deletion: the API route, the Settings row, and a public deletion web page. See Blocker 1 in `data-safety.md`, Part 2.
V14. Redo the store forms. App access: add a note that sign-in is optional and uses the reviewer's own Google account. Data safety: switch to the version 2 answers and give the account deletion web link. Content rating: users see each other's league names. Listing: add the sign-in paragraph from `listing.md`. Privacy policy: publish the version 2 text.
V15. Test on a release build from the internal track, which is signed by Google: sign in with Google, sync, join and leave the league, delete the account.

### Founder questions for version 2 only

Dropped from the version 1 list because they only matter with sign-in:

1. Who builds the account deletion flow, and by when?
2. What is the public address of the account deletion page?
3. Does the league need a way to report a bad display name?
