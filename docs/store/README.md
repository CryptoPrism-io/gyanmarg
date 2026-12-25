# Polymind store kit

> **Company identifiers, confirmed by the founder on 7 Dec 2026.** Legal name: TRINETRY INFOTECH PRIVATE LIMITED. CIN: U62099PN2025PTC247965. **D-U-N-S number: 771801663.** Both stores: organization (company) account. Any line below that asks whether a D-U-N-S number exists, or personal versus organization, is answered by this note.


> **Update, 7 Dec 2026. This replaces any line below that says the iOS app is unbuilt or untested.**
> - The iOS app builds for the simulator with no errors and passes 23 of 23 scripted checks on an iPhone 18 Pro simulator (iOS 27.2). Results: `evidence/ios/results.json`.
> - Not checked on iPhone: the share sheet (iOS opens it only on a real tap) and reading with the network cut (the simulator cannot cut it).
> - The project is iPhone only (`TARGETED_DEVICE_FAMILY = 1`), so no iPad screenshots are needed.
> - iPhone screenshots exist at 1206 x 2622 and 1320 x 2868, with no alpha channel: `screenshots/app-store-iphone/`.
> - With sign-in off, the sign-in plugin is built without its SDKs on both platforms. The iOS build fetches no Facebook or Google package, and the Android release declares the internet permission only.
> - Still not done: an archive signed for the App Store. That needs the paid Apple Developer account.


Everything needed to put the Polymind app on Google Play and the Apple App Store. Paths are relative to the worktree root.

## The version 1 decision

Version 1 of the mobile app ships without sign-in.

- The mobile build leaves out the Firebase values and `VITE_POLYMIND_API_URL`. So `isSyncConfigured` is false (`app/src/sync/session.ts:25-27`) and the app hides sign-in and sync.
- No account is created. Nothing is sent to the Polymind API. Analytics is off, because the mobile build has no `VITE_ANALYTICS`.
- App ID `com.trinetry.polymind`, version 0.1.0. Android targets SDK 37 and needs SDK 26 or later. iOS needs 16 or later.

Sign-in, sync and the weekly league are version 2. Each file keeps its version 2 material in a section of its own.

## Files

| File | What it is |
|---|---|
| `listing.md` | Store copy for both stores, with character counts, category and content rating notes |
| `data-safety.md` | Play Data safety and Apple privacy label answers. Part 1 is version 1. Part 2 is version 2. |
| `privacy-policy-draft.md` | Policy text. A version 1 app section first, then the version 2 analysis and draft. |
| `submission-checklist-google-play.md` | Steps from account to release on Play. Sign-in steps are at the end. |
| `submission-checklist-app-store.md` | Steps from account to release on the App Store. Sign-in steps are at the end. |
| `evidence/android/` | Screenshots and `results.json` from the Android emulator test run. Not edited here. |

## Build commands

Android signed release bundle. Set `JAVA_HOME` to a JDK 21 and `ANDROID_HOME` to the Android SDK first.

```
cd app && npm run build:mobile && cd android && ./gradlew bundleRelease
```

Output: `app/android/app/build/outputs/bundle/release/app-release.aab`.

Signing reads `~/.config/polymind-keys/keystore.properties` (`app/android/app/build.gradle:10-13`). The keystore is in the same folder. The owner must back it up. Upload key SHA-1: `C3:D1:AC:51:01:03:8B:65:03:D1:87:83:4F:4D:1D:A3:80:EB:95:18`.

iOS. The project exists at `app/ios`. It has not been built or run yet. `npm run build:mobile` from `app/` syncs the web files into it. Then open `app/ios/App/App.xcodeproj` in Xcode.

## What does not match the version 1 decision yet

Found in the code and the built Android release on 2026-12-06. Details are in `data-safety.md`, Part 1.

1. The built Android release declares the advertising ID permission (`com.google.android.gms.permission.AD_ID`) and other ad permissions. The source manifest has INTERNET only. The extra lines come in with the Facebook SDK that the unused sign-in plugin pulls in. Play will reject a "no advertising ID" declaration until this is fixed.
2. `app/index.html:139-141` asks the web view to connect to three Google Firebase hosts at start-up. No app data is sent. It still means the app is not silent on the network.
3. The League tab still shows on the You page (`app/src/screens/You.tsx:33`) with one line that says leagues need sign-in (`app/src/league/LeagueTab.tsx:374`).
4. The in-app Privacy and Terms pages still describe sign-in, sync and the League (`app/src/screens/PrivacyPolicy.tsx:57-84`, `app/src/screens/TermsOfService.tsx:65-78`).
5. Share links still carry a first name and reading numbers when the reader shares (`app/src/share/invite.ts:61-83`). This is the reader's choice. League rank and tier cannot appear with sign-in off.
6. Android's own backup is on (`android:allowBackup="true"`, `app/android/app/src/main/AndroidManifest.xml:4`).

## NEEDS FOUNDER INPUT for version 1

One list for all files. The file named after each item has the detail.

Accounts and company

1. Google Play: personal or organization account? **Answered: organization.** (`submission-checklist-google-play.md`)
2. Apple: individual or organization enrollment? Is there a public company website on the `trinetryinfotech.com` domain? (`submission-checklist-app-store.md`)
3. Does Trinetry Infotech have a D-U-N-S number? **Answered: yes, 771801663.** (both checklists)
4. Which public email and website should the store pages show? Is `yogesh.sahu@trinetryinfotech.com` the address you want public, and is the Grievance Officer contact still correct? (`submission-checklist-google-play.md`, `privacy-policy-draft.md`)
5. Is the registered company name exactly "Trinetry Infotech Pvt Ltd"? **Answered: the legal name is TRINETRY INFOTECH PRIVATE LIMITED.** (`privacy-policy-draft.md`)
6. Is the name "Polymind" free to use on both stores and clear of trademarks? (`listing.md`)
7. Where are the two backups of the upload keystore in `~/.config/polymind-keys/`, and who else can reach them? (`submission-checklist-google-play.md`)

Build decisions

8. Remove the Facebook SDK from the Android build by config, or leave the sign-in plugin out of version 1? (`data-safety.md`, open item 1)
9. Will the three connection hints in `app/index.html:139-141` be removed from the mobile build? (`data-safety.md`, open item 2)
10. Hide the League tab in version 1, or keep it with its one line? (`listing.md`)
11. Will `android:allowBackup` stay `true`? (`data-safety.md`, `privacy-policy-draft.md`)
12. Will analytics stay off in the Android and iOS builds? (`data-safety.md`)
13. iPhone only, or iPad too? The project is set to both today. (`submission-checklist-app-store.md`)
14. What does the Xcode privacy report show for the first iOS archive? (`data-safety.md`)

Privacy policy and website

15. What public address will host the privacy policy? Will there be a custom domain before launch? (`privacy-policy-draft.md`)
16. One policy page for the website and the app with an app section, or a separate page for the app? (`privacy-policy-draft.md`)
17. Is analytics on for the website today, and with which provider? Share links from the app open on the website. (`privacy-policy-draft.md`)
18. Is CloudFront or S3 access logging on for the website, and does it keep the query string of share links? They carry a first name. (`data-safety.md`)
19. What is the support page address? Apple requires one. (`submission-checklist-app-store.md`)

Content

20. What target age group will you declare on Google Play? (`listing.md`)
21. Do any lessons hold mature material? Nobody has reviewed 5,173 lessons for it. (`listing.md`)
22. Do any lessons give health or medical guidance? (`listing.md`)
23. Do lessons quote other authors at length, and do you hold the rights to all lesson text and cover art? (`submission-checklist-app-store.md`)

Store assets and release

24. Who makes the Play feature graphic and screenshots, and the iOS screenshots? (both checklists)
25. Who are the 12 or more closed test testers, if the Play account is personal? (`submission-checklist-google-play.md`)
26. Which countries? (both checklists)
27. Which contact name and phone number go to App Review? (`submission-checklist-app-store.md`)

Old data, not tied to the app

These do not change the version 1 app's form answers. Answer them before any policy that says what the company holds is published.

28. Does the table `polymind-beta-users` hold rows? It would hold names, emails, ages and genders. (`privacy-policy-draft.md`, version 2 Part 3)
29. Is the old Firestore database deleted? (same place)
30. Are the Razorpay functions in `functions/src/index.ts` deployed anywhere? The policy says we never handle payments. (same place)

## Dropped from the version 1 list

These only matter when sign-in is on. They stay in the version 2 sections.

1. Who builds the account deletion flow, and by when? Account deletion is a blocker for version 2 on both stores. It does not block version 1, because version 1 has no account.
2. What is the public address of the account deletion page?
3. Will Sign in with Apple be on at iOS launch?
4. Which demo account goes to App Review?
5. Does the league need a way to report a bad display name?
6. How many days do deleted records stay in backups?
7. Has anyone read Google's data disclosure page for the Firebase and Google sign-in SDKs?
8. The API CORS fix for the app's web view origin. It was a blocker in the first draft. It is a version 2 step now.

## Releasing

One branch holds the code for the website and both apps. A release is marked with a tag, one per platform, on the commit the upload file was built from.

| Platform | Tag | Version lives in |
|---|---|---|
| Android | `android-v0.1.0` | `versionName` and `versionCode` in `app/android/app/build.gradle` |
| iPhone | `ios-v0.1.0` | `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in `app/ios/App/App.xcodeproj/project.pbxproj` |

Steps for a release:

1. Raise the version. Google needs a higher `versionCode` for every upload, and Apple a higher build number for every upload of the same version.
2. From `app/`: `npm run release:android`. The signed bundle is `app/android/app/build/outputs/bundle/release/app-release.aab`.
3. Run the checks: `node scripts/native-check.mjs android/app/build/outputs/apk/debug/app-debug.apk` and `node scripts/native-check-ios.mjs "iPhone 18 Pro"`.
4. Upload to the store's test track first (Play internal testing, TestFlight), then promote the same file.
5. Tag the commit and push the tag: `git tag -a android-v0.1.0 -m "Android 0.1.0" && git push origin android-v0.1.0`.

A fix to a version that is already in a store starts from its tag on a short branch, gets a new patch version and tag, and is merged back.

Merging to `master` deploys the website at once. The apps change only when a new file is uploaded to a store.

## Demo app

A cut-down build for showing the app to people before launch. It holds one module from each of the 14 shelves, each cut to its first levels: 505 of 5,173 lessons (9.8%). The other lessons are not inside the file. Module names, descriptions and cover pictures for the whole library are still in it.

- Which modules, and the cap per module: `app/scripts/demo.json`.
- Build, from `app/`: `npm run build:demo`, then `cd android && ./gradlew -Pdemo assembleRelease`.
- It installs as "Polymind Demo" with the id `com.trinetry.polymind.demo`, so it can sit beside the full app.
- Check it: `POLYMIND_APP_ID=com.trinetry.polymind.demo node scripts/native-check.mjs <debug apk>`.
- After a demo build, run `npm run build:mobile` before building the full app. Both builds write to the same folders.
