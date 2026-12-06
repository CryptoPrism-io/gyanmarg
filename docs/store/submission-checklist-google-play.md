# Google Play submission checklist for Polymind

From account creation to release. Package name `com.trinetry.polymind` (`app/capacitor.config.ts:4`, `app/android/app/build.gradle`). Paths are relative to the worktree root.

Store rules below were read on the official Google pages on 2026-12-06. Each rule has its link. Rules change. Read the page again on the day you submit.

## Stop first: open blockers

Do not start a production review until these are closed. Details and evidence are in `data-safety.md`.

1. No account deletion in the app or the API. Google requires an in-app path and a web link. (https://support.google.com/googleplay/android-developer/answer/13327111)
2. Sync and league calls are blocked by CORS from the app's web view. Measured on 2026-12-06.
3. No public privacy policy page with the mobile text. See `privacy-policy-draft.md`.

You can still do steps 1 to 21 and run the closed test while these are fixed.

## A. Developer account

1. Decide the account type: personal or organization.
   NEEDS FOUNDER INPUT: Which type? The publisher is Trinetry Infotech Pvt Ltd, which points to an organization account. Google's page says personal accounts must complete app testing and device verification before publishing. So an organization account may skip the 14-day test in section F. Confirm this on Google's "Choose a developer account type" page, which was not opened today.
2. Create the account at Play Console. The fee is a one-time US$25. Prepaid cards are not accepted. You must be 18 or older. (https://support.google.com/googleplay/android-developer/answer/6112435)
3. Complete identity verification. Google may ask for a government ID and a card in your legal name. (same page)
   NEEDS FOUNDER INPUT: Does Trinetry Infotech have a D-U-N-S number? Google's page read today does not mention it. From general knowledge, Google asks organization accounts for one. Apple requires one for organizations, so you need it either way.
4. Personal accounts only: verify an Android device with the Play Console mobile app. (same page)
5. Set the public developer name, contact email and website.
   NEEDS FOUNDER INPUT: Which email and website should the store show? The repo has `yogesh.sahu@trinetryinfotech.com` (`firebase.json:9`). The site has no own domain yet (`app/scripts/site.json`).

## B. Signing

6. Create an upload keystore. Keep it outside the repo. Example:
   `keytool -genkeypair -v -keystore polymind-upload.jks -alias polymind-upload -keyalg RSA -keysize 2048 -validity 10000`
7. Back up the keystore file and its passwords in two safe places. If Play App Signing is on, a lost upload key can be reset by Google. A lost key without Play App Signing cannot.
8. Create the properties file the build reads. The uncommitted change in `app/android/app/build.gradle` reads `storeFile`, `storePassword`, `keyAlias` and `keyPassword` from `~/.config/polymind-keys/keystore.properties`, or from the path in the env var `POLYMIND_KEYSTORE_PROPERTIES`. Without the file a release build is left unsigned. This change was still being edited by another session on 2026-12-06. Check the final file.
9. Print the upload key SHA-1. You need it in section C.
   `keytool -list -v -keystore polymind-upload.jks -alias polymind-upload`
10. In Play Console, create the app (step 22), then accept Play App Signing when you upload the first bundle. Google then holds the app signing key and re-signs every release.
11. After the first upload, open Play Console, App integrity, App signing. Copy the "App signing key certificate" SHA-1. You need it in section C as well. Store builds are signed with this key, not your upload key.

## C. Firebase and Google Cloud console for native Google sign-in

The app asks the phone for a Google ID token, then signs in to Firebase with it (`app/src/sync/nativeSignIn.ts:35-37`). Three things must match: the package name, the SHA-1 of the key that signed the installed build, and the web client ID.

The Firebase project is `social-data-pipeline-and-push` (`infra/polymind-api/template.yaml:11-13`). The API accepts tokens for that project only (`infra/polymind-api/src/index.mjs:70-71`). Do not create a new project.

12. Firebase console, Authentication, Sign-in method: confirm Google is enabled. (https://firebase.google.com/docs/auth/android/google-signin)
13. Firebase console, Project settings, General, Your apps: add an Android app with package name `com.trinetry.polymind`.
14. In that Android app, under "SHA certificate fingerprints", add the upload key SHA-1 from step 9. (same Firebase page)
15. Add the debug keystore SHA-1 too, if you test debug builds on a phone.
16. Add the Play App Signing SHA-1 from step 11. The sign-in plugin's README says this is "required for Play Store builds even if your upload key SHA-1 is already registered" (`app/node_modules/@capgo/capacitor-social-login/README.md:559`).
17. Open Google Cloud console, APIs and Services, Credentials, for the same project. Check there is an OAuth client of type Android for `com.trinetry.polymind` with each SHA-1. Adding fingerprints in Firebase normally creates these. If one is missing, create it by hand. (https://console.cloud.google.com/apis/credentials)
18. On the same Credentials page, find the client of type "Web application". Copy its client ID.
19. Put it in `app/.env.mobile.local` as `VITE_GOOGLE_WEB_CLIENT_ID=<web client id>` (`app/.env.example:20-22`). Use the Web client ID, not the Android one. The plugin README calls using the Android ID here a "common mistake" (`README.md:553`). The app refuses Google sign-in if this value is empty (`nativeSignIn.ts:23`). The key is already present in `app/.env.mobile.local`. Check its value is the Web client.
20. Check the OAuth consent screen: app name "Polymind", support email, and publishing status "In production". A consent screen in "Testing" only lets listed test users sign in. That last point is from general knowledge.
21. You do not need `google-services.json` for this sign-in. The app starts Firebase from `VITE_FIREBASE_*` values (`app/src/sync/firebase.ts:13-20`). `build.gradle` applies the Google services plugin only if that file exists.

Also needed for sign-in to be useful: add the app's web view origin to the API's `AllowedOrigins` and redeploy (`template.yaml:14-16`). See Blocker 2 in `data-safety.md`.

## D. Create the app and fill the store listing

22. Play Console, Create app. Name `Polymind`. Default language. App, not game. Free.
    Note: an app set to free cannot be changed to paid later. This is from general knowledge.
23. Main store listing. Paste from `listing.md`. Limits: app name 30 characters, short description 80, full description 4,000. (https://support.google.com/googleplay/android-developer/answer/9859152)
24. Upload graphics. Sizes as published on 2026-12-06 at https://support.google.com/googleplay/android-developer/answer/9866151 :

| Asset | Requirement |
|---|---|
| App icon | 512 x 512 px, 32-bit PNG with alpha, up to 1024 KB |
| Feature graphic | 1024 x 500 px, JPEG or 24-bit PNG without alpha |
| Phone screenshots | 2 to 8. JPEG or 24-bit PNG without alpha. Each side 320 to 3,840 px. 9:16 portrait or 16:9 landscape. The long side at most 2.3 times the short side. Up to 8 MB each. |
| 7-inch tablet, 10-inch tablet, Chromebook screenshots | Optional. 4 to 8 each. 1,080 to 7,680 px per side. 16:9 or 9:16. |

    The page gives two different upper limits (3,840 and 7,680 px). A 1080 x 1920 screenshot fits every rule on it. The 1024 x 1024 source icon is at `app/resources/icon-only.png`. Scale it to 512 x 512.
25. Take screenshots from the real Android build, not from the website. Suggested screens: Library, a module's contents, a lesson in Reels, a lesson in Book pages, the Aa sheet, the You page. Do not show a screen with the quiz option.
    NEEDS FOUNDER INPUT: Who makes the feature graphic and the screenshots? None exist in the repo for store sizes.
26. Set the category. Suggestion in `listing.md`: Education.
27. Add contact details: email is required.

## E. App content declarations

All under Play Console, Policy, App content. Answers come from `data-safety.md` and `listing.md`.

28. Privacy policy: paste the public link. It must work, must not be a PDF, and should name the app or the developer.
    NEEDS FOUNDER INPUT: What is the link? `https://d38xyhaonwcjz3.cloudfront.net/privacy` returns HTTP 200, but its raw HTML has no policy text. The text appears only after the script runs. A static page is safer.
29. App access: choose "All functionality is available without special access". Every screen opens without sign-in (`CLAUDE.md`, Routing). Add a note that sign-in is optional and uses the reviewer's own Google account.
30. Ads: No.
31. Content rating: fill the IARC questionnaire. Use the facts table in `listing.md`. Answer the questions about lesson themes only after the content review listed there.
32. Target audience and content: pick the age groups.
    NEEDS FOUNDER INPUT: Which age groups? See `listing.md`.
33. Data safety: enter the answers from `data-safety.md`. In the deletion section, give the account deletion web link. This cannot be completed honestly until Blocker 1 is closed.
34. Government apps, financial features, health: answer No to government and financial features. Health depends on the lesson review in `listing.md`.
35. News app: No.
36. Advertising ID: declare that the app does not use it. Check the merged manifest of the release build first for `com.google.android.gms.permission.AD_ID`. The source manifest has `INTERNET` only (`app/android/app/src/main/AndroidManifest.xml:34`). A library can add more.

## F. Build and test

37. Check the target API level. New apps must target Android 16 (API level 36) or higher since 31 August 2026. (https://support.google.com/googleplay/android-developer/answer/11926878) The project targets 37 (`app/android/variables.gradle`). This passes.
38. Set `versionCode` and `versionName` in `app/android/app/build.gradle`. Every upload needs a higher `versionCode`. It is 1 today.
39. Build the web bundle and sync it: `npm run build:mobile` from `app/` (`app/package.json:9`). Do not run it while another process owns `app/dist`.
40. Build the release bundle: `./gradlew bundleRelease` from `app/android`. The output is an `.aab` file. Play requires the bundle format for new apps. That is from general knowledge.
41. Install the release build on a real phone. Test: first open with no network, read a lesson in each mode, sign in with Google, sync, join and leave the league, share an image, export a backup, the Android Back button, Privacy and Terms links in Settings (`app/src/screens/Settings.tsx:123-124`).
42. Internal testing track: upload the bundle, add your own email, install from the Play link. Sign in again here. This build is signed by Google, so it proves step 16.
43. Closed testing. Personal accounts created after 13 November 2023 must do this before production. The rule: "at least 12 testers must be opted in to your closed test when you apply for production access", and they "must have been opted in continuously for the preceding 14 days". A tester who leaves and rejoins starts again. (https://support.google.com/googleplay/android-developer/answer/14151465)
    a. Create a closed testing track and upload the bundle.
    b. Add at least 12 testers by email list or Google Group. Recruit more than 12, because some will drop out.
    c. Send each tester the opt-in link. Each must accept and install.
    d. Keep them opted in for 14 days in a row. Ship at least one update in that time and collect their feedback. Google asks about this in the application.
    NEEDS FOUNDER INPUT: Who are the 12 or more testers? They need Google accounts and Android phones.
44. Apply for production access. Play Console, Dashboard, apply for production. Fill three parts: about your closed test, about your app, about your production readiness. Click Apply at the end. (same page as step 43)
45. Wait for Google's answer on production access.

## G. Release

46. Close all three blockers at the top. Recheck the Data safety form after the deletion flow ships.
47. Pre-launch report: read it in Play Console after the closed test upload. Fix crashes it finds.
48. Production track: create a release, upload the bundle or promote the tested one, write release notes.
49. Choose countries.
    NEEDS FOUNDER INPUT: Which countries? Lessons are in English. The policy is written under Indian law.
50. Start with a staged rollout, for example 20 percent. Send for review.
51. After approval, watch Play Console for crashes and policy emails. Raise the rollout to 100 percent.
52. Update the in-app Privacy page so it matches the published policy (`app/src/screens/PrivacyPolicy.tsx`).

## All founder questions in this file

1. Personal or organization account?
2. Is there a D-U-N-S number for Trinetry Infotech?
3. Which public email and website on the store page?
4. Who makes the feature graphic and screenshots?
5. What is the public privacy policy link?
6. Which target age groups?
7. Who are the closed test testers?
8. Which countries?
