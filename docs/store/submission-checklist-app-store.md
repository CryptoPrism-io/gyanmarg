# Apple App Store submission checklist for Polymind

> **Company identifiers, confirmed by the founder on 7 Dec 2026.** Legal name: TRINETRY INFOTECH PRIVATE LIMITED. CIN: U62099PN2025PTC247965. **D-U-N-S number: 771801663.** Both stores: organization (company) account. Any line below that asks whether a D-U-N-S number exists, or personal versus organization, is answered by this note.


> **Update, 7 Dec 2026. This replaces any line below that says the iOS app is unbuilt or untested.**
> - The iOS app builds for the simulator with no errors and passes 23 of 23 scripted checks on an iPhone 18 Pro simulator (iOS 27.2). Results: `evidence/ios/results.json`.
> - Not checked on iPhone: the share sheet (iOS opens it only on a real tap) and reading with the network cut (the simulator cannot cut it).
> - The project is iPhone only (`TARGETED_DEVICE_FAMILY = 1`), so no iPad screenshots are needed.
> - iPhone screenshots exist at 1206 x 2622 and 1320 x 2868, with no alpha channel: `screenshots/app-store-iphone/`.
> - With sign-in off, the sign-in plugin is built without its SDKs on both platforms. The iOS build fetches no Facebook or Google package, and the Android release declares the internet permission only.
> - Still not done: an archive signed for the App Store. That needs the paid Apple Developer account.


From account creation to release. Bundle ID `com.trinetry.polymind` (`app/capacitor.config.ts:4`). Paths are relative to the worktree root.

Store rules below were read on the official Apple pages on 2026-12-06. Each rule has its link. Rules change. Read the page again on the day you submit.

## Version 1 is a release without sign-in

Version 1 has no account, no sync and no league. So the main path below has no Sign in with Apple, no Google sign-in setup, no account deletion and no API change. All of that is in "Version 2: when sign-in is turned on" at the end.

## State of the iOS app today

- The iOS project exists at `app/ios`. It has not been built or run. Nothing in this file has been tested on an iPhone.
- Bundle ID `com.trinetry.polymind`, version 0.1.0, build 1, iOS 16.0 or later (`app/ios/App/App.xcodeproj/project.pbxproj:304`, `:302`, `:295`, `:297`).
- The project targets iPhone and iPad (`TARGETED_DEVICE_FAMILY = "1,2"`, `project.pbxproj:308`, `:329`).
- Plugins are linked with Swift Package Manager (`app/ios/App/CapApp-SPM/Package.swift`). The sign-in plugin is in that list. It brings the Facebook SDK and Google Sign-In into the app (`app/node_modules/@capgo/capacitor-social-login/Package.swift:15-17`). Version 1 never calls them.
- The plugin README says Capacitor 9 needs iOS 16 or later and Xcode 27 (`app/node_modules/@capgo/capacitor-social-login/README.md:79`). You need a Mac with that Xcode.
- The web files copied into the iOS project were built without the Firebase values. A search of `app/ios/App/App/public` for a Firebase key or the API address found nothing.

## Stop first: open items for version 1

1. The iOS app has never been built. Step 9 is the first real test.
2. No public privacy policy page with the app text. See `privacy-policy-draft.md`.
3. Risk, not a hard block: guideline 4.2 says an app "should include features, content, and UI that elevate it beyond a repackaged website". (https://developer.apple.com/app-store/review/guidelines/) Polymind is the web app in a web view. Reviewers may raise this. Points in its favour that the code supports: every lesson is inside the app and reads with no network, Listen uses the phone's own speech engine (`app/src/native/shims.ts:38-41`), share and save use the phone's share sheet (`shims.ts:18-33`), progress is kept in native storage (`app/src/native/storage.ts`), and there is a native splash and status bar (`app/src/native/setup.ts`). The first three were measured on Android only. Whether that is enough is Apple's call. This is a guess.
4. The League tab still shows on the You page with the line "Leagues need sign-in, which this copy of Polymind does not have." (`app/src/league/LeagueTab.tsx:374`). A reviewer may read that as an unfinished feature. Apple's guideline 2.1 asks for complete apps. Hide the tab in the mobile build or accept the risk.
5. The in-app Privacy and Terms pages still describe sign-in and the League (`app/src/screens/PrivacyPolicy.tsx:57-84`, `app/src/screens/TermsOfService.tsx:65-78`).

## A. Developer account

1. Enroll in the Apple Developer Program. It costs 99 USD per membership year. (https://developer.apple.com/programs/enroll/)
2. Enroll as an organization so the store shows "Trinetry Infotech Pvt Ltd" as seller. Apple then requires: a legal entity, a D-U-N-S Number, a work email on the organization's domain, a public working website on that domain, and a person with authority to sign for the company. Individual enrollment shows your personal legal name as the seller. (same page)
   NEEDS FOUNDER INPUT: Individual or organization? Does Trinetry Infotech have a D-U-N-S number? Is there a public company website on the `trinetryinfotech.com` domain?
3. Turn on two-factor authentication for the Apple Account. (same page)
4. Accept the Apple Developer Program License Agreement and pay.
5. In App Store Connect, Business, sign the free apps agreement. The wording of this step is from general knowledge.

## B. Build the iOS project for the first time

6. Check `app/.env.mobile.local`. For version 1 the seven `VITE_FIREBASE_*` and `VITE_POLYMIND_API_URL` lines must be absent or commented out, `VITE_ANALYTICS` must be absent, and `VITE_APPLE_SIGNIN` must not be `1`. The Firebase and API lines are commented out today. The value of `VITE_APPLE_SIGNIN` was not read. With sign-in off it has no effect, because the buttons it controls are hidden.
7. On a Mac, from `app/`: `npm run build:mobile`. This builds the web files and syncs them into `app/ios` (`app/package.json:9`). Do not run it while another process owns `app/dist`.
8. Open `app/ios/App/App.xcodeproj` in Xcode. Set the Team. Check the bundle identifier is `com.trinetry.polymind`. The bundle ID cannot be changed after you upload a build. (https://developer.apple.com/help/app-store-connect/reference/app-information/app-information)
9. Run the app on a simulator and on a real iPhone. This has never been done. Watch for a crash at launch from the linked Facebook or Google code, which has no configuration in `Info.plist`. Whether it needs any is not known. If it crashes, the simplest fix for version 1 is to leave the sign-in plugin out of the mobile build.
10. Check icons and splash. `app/ios/App/App/Assets.xcassets` has `AppIcon.appiconset` and `Splash.imageset`. The App Store icon must have no transparency. `app/resources/icon-only.png` was RGBA when last checked, so check the 1024 px icon is opaque. The no-transparency rule is from general knowledge.
11. Decide iPhone only or iPhone and iPad. The project is set to both today. If the app runs on iPad, 13-inch iPad screenshots are required (step 17) and the layout must be tested on an iPad.
    NEEDS FOUNDER INPUT: iPhone only, or iPad too?

## C. Signing

12. Apple Developer, Certificates, Identifiers and Profiles, Identifiers: register the App ID `com.trinetry.polymind`. Do not enable "Sign In with Apple" for version 1.
13. In Xcode, Signing and Capabilities: turn on "Automatically manage signing". Xcode creates the certificate and provisioning profile. Add no capability for version 1.
14. If you sign by hand instead: create an Apple Distribution certificate and an App Store provisioning profile for the App ID, and select them in Xcode. This step is from general knowledge.

## D. App Store Connect record

15. App Store Connect, Apps, New App. Platform iOS. Name `Polymind` (2 to 30 characters). Primary language. Bundle ID `com.trinetry.polymind`. SKU, for example `polymind-ios`. The SKU allows letters, numbers, hyphens, periods and underscores, and cannot be changed later. (https://developer.apple.com/help/app-store-connect/reference/app-information/app-information)
16. Paste the text from `listing.md`. Limits: subtitle 30 characters, promotional text 170, description 4,000, keywords 100 bytes. (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) The description says lessons read with no network and that Listen reads aloud. Confirm both on an iPhone first (step 24).
17. Screenshots. Sizes as published on 2026-12-06 at https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications :

| Display | Portrait size in px | Needed? |
|---|---|---|
| iPhone, Dynamic Island (medium) | 1179 x 2556 or 1206 x 2622 | Required: at least one screenshot. |
| iPhone, Face ID (large) | 1284 x 2778 or 1242 x 2688 | Required if the app runs on iPhone and you give no Dynamic Island (large) set. |
| iPhone, Dynamic Island (large) | 1260 x 2736, 1290 x 2796 or 1320 x 2868 | Optional. Giving this set covers the row above. |
| iPad 13-inch | 2064 x 2752 or 2048 x 2732 | Required only if the app runs on iPad. |
| Other iPhone and iPad sizes | See the Apple page | Optional. Apple scales from the larger sets. |

    Landscape is the same numbers swapped. Format: `.jpeg`, `.jpg` or `.png`, with no alpha channel. 1 to 10 screenshots per device size. Take them from the iOS build, not the website and not the Android build. Do not show the League tab or any sign-in screen.
    NEEDS FOUNDER INPUT: Who makes the iOS screenshots? None exist.
18. Support URL: required. It must lead to real contact information.
    NEEDS FOUNDER INPUT: What is the support page address? None exists in the repo.
19. Privacy Policy URL: required for iOS apps. Use the public link for the text in `privacy-policy-draft.md`.
    NEEDS FOUNDER INPUT: What is the link? Same question as on Play.
20. Copyright: the year and the owner, for example `2026 Trinetry Infotech Pvt Ltd`. Apple adds the symbol.
21. Category: Education. Secondary: Books. Suggestion from `listing.md`. Age rating: fill the questionnaire from the facts in `listing.md`. Lesson themes need the content review listed there.
22. Content rights: the form asks if the app has third-party content. Lessons mention books by other authors (`app/src/screens/TermsOfService.tsx:86`).
    NEEDS FOUNDER INPUT: Do lessons quote other authors at length, and do you have the right to use all lesson text and cover art?
23. Price: Free. Choose countries. App Privacy: enter the version 1 answers from `data-safety.md`. Tracking: No. Data collection: "Data Not Collected", after the privacy report check in step 26.
    NEEDS FOUNDER INPUT: Which countries?

## E. Build, test, submit

24. Test on a real iPhone. Nothing below has been run on iOS: first open with no network, a lesson never opened before with no network, each of the nine reading modes, Listen, search, share an image, save an image, Export backup, Import backup, an outside link, progress kept after the app is closed, Privacy and Terms links (`app/src/screens/Settings.tsx:123-124`). Check that no sign-in button shows anywhere.
25. In Xcode: select "Any iOS Device", Product, Archive.
26. Make the privacy report for the archive in Xcode's Organizer. The Facebook SDK and Google Sign-In are linked in. Check what their privacy files add to the report before you choose "Data Not Collected". What those files contain was not read.
    NEEDS FOUNDER INPUT: What does the Xcode privacy report show for the first archive?
27. Distribute App, App Store Connect, Upload. Export compliance: `Info.plist` already sets `ITSAppUsesNonExemptEncryption` to false (`app/ios/App/App/Info.plist:23-24`), so Xcode should not ask.
28. TestFlight: add yourself as an internal tester and install from there.
29. App Review Information. There is no login in version 1, so no demo account is needed. Put in the notes: the app has no account and no purchases, every lesson is inside the app, and progress stays on the phone. Notes can be up to 4,000 bytes. The phone number needs a `+` and country code. (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)
    NEEDS FOUNDER INPUT: Which contact name and phone number go to App Review?
30. Select the build on the version page. Choose manual or automatic release. Click Add for Review, then Submit.
31. Answer App Review messages in App Store Connect. A 4.2 rejection is possible (see the risk at the top).
32. After approval, release. Make the in-app Privacy page match the published policy (`app/src/screens/PrivacyPolicy.tsx`).

## Founder questions for version 1 in this file

1. Individual or organization enrollment? D-U-N-S number? Company website on the company domain?
2. iPhone only, or iPad too?
3. Who makes the iOS screenshots?
4. What is the support URL?
5. What is the public privacy policy link?
6. Do you hold rights to all lesson text and art?
7. Which countries?
8. What does the Xcode privacy report show for the first archive?
9. Which contact name and phone number go to App Review?

## Version 2: when sign-in is turned on

None of this is needed for version 1. Do all of it before you ship an iOS build with the Firebase values and `VITE_POLYMIND_API_URL` set. Steps are numbered V1 to V19.

### Blockers for version 2

Details and evidence are in `data-safety.md`, Part 2.

1. Account deletion. Apple's guideline 5.1.1(v): "If your app supports account creation, you must also offer account deletion within the app." An email request does not pass. (https://developer.apple.com/support/offering-account-deletion-in-your-app/) Nothing in the app or the API can delete an account today. This blocks any release with sign-in. It does not block version 1.
2. Sign in with Apple must be on. Guideline 4.8 says an app that uses a login such as Google Sign-In "must also offer as an equivalent option another login service" that limits data to name and email and lets users keep their email private. Sign in with Apple meets that. (https://developer.apple.com/app-store/review/guidelines/) It is written but off. It shows only when `VITE_APPLE_SIGNIN=1` and the platform is iOS (`app/src/native/platform.ts:13`).
3. With Sign in with Apple, account deletion must also revoke the Apple token. Firebase's guide says to ask the user to sign in again, revoke the token, then delete the account. (https://firebase.google.com/docs/auth/ios/apple) This is not built.
4. API CORS. Sync and league calls are blocked from the app's web view. Measured on 2026-12-06 for the default origins.

### Firebase and Google Cloud console for native Google sign-in on iOS

The Firebase project is `social-data-pipeline-and-push` (`infra/polymind-api/template.yaml:11-13`). Use the same project as the web and Android apps.

V1. Firebase console, Project settings, General, Your apps: add an iOS app with bundle ID `com.trinetry.polymind`.
V2. Download `GoogleService-Info.plist`. You need two values from it: `CLIENT_ID` and `REVERSED_CLIENT_ID`. The app does not need the file itself at run time, because it starts Firebase from `VITE_FIREBASE_*` values (`app/src/sync/firebase.ts:13-20`).
V3. Put `CLIENT_ID` in `app/.env.mobile.local` as `VITE_GOOGLE_IOS_CLIENT_ID=<ios client id>` (`app/.env.example`, "Capacitor app only" block; read at `app/src/sync/nativeSignIn.ts:15`).
V4. Keep `VITE_GOOGLE_WEB_CLIENT_ID=<web client id>` in the same file. It is the OAuth client of type "Web application" in Google Cloud console, Credentials. Both platforms ask for tokens against it.
V5. Uncomment the `#v2` lines in `app/.env.mobile.local` so the Firebase values and `VITE_POLYMIND_API_URL` are set.
V6. Add the reversed client ID as a URL scheme. In Xcode, target, Info, URL Types, add one with URL Schemes set to the `REVERSED_CLIENT_ID` value. It looks like `com.googleusercontent.apps.<numbers>`. This writes `CFBundleURLTypes` in `app/ios/App/App/Info.plist`. Google's sign-in returns to the app through this scheme.
V7. Read the plugin's Google setup guide for any other `Info.plist` key, `AppDelegate` change or `SceneDelegate` change it needs for version 9.0.1. The README links to it (`app/node_modules/@capgo/capacitor-social-login/README.md:468`, `:652`). That guide was not opened, so V6 and V7 are unverified beyond the README.
V8. Firebase console, Authentication, Sign-in method: confirm Google is enabled.

### Sign in with Apple

Steps from Firebase's guide, read 2026-12-06: https://firebase.google.com/docs/auth/ios/apple

V9. Apple Developer, Identifiers: on the App ID `com.trinetry.polymind`, enable the capability "Sign In with Apple". In Xcode, Signing and Capabilities, add the capability "Sign in with Apple".
V10. Apple Developer, Identifiers: create a Services ID. Associate it with the app. Register the return URL `https://<firebase-project-id>.firebaseapp.com/__/auth/handler`. Note the Services ID. Check the exact host against `VITE_FIREBASE_AUTH_DOMAIN` in your env file.
V11. Apple Developer, Keys: create a "Sign in with Apple" private key. Save the key file and note the Key ID. Note your Team ID.
V12. Firebase console, Authentication, Sign-in method: enable Apple. Enter the Services ID. In "OAuth code flow configuration" enter the Team ID, the Key ID and the private key.
V13. Nonce: Firebase requires a fresh random nonce per sign-in. Apple gets its SHA-256 hash and Firebase gets the raw value. The code already does this (`app/src/sync/nativeSignIn.ts:27-32`).
V14. Set `VITE_APPLE_SIGNIN=1` in `app/.env.mobile.local`. The key is already in the file. Check its value.
V15. Rebuild and test on a real iPhone: Settings shows both "Sign in with Google" and "Sign in with Apple" (`app/src/screens/settings/Data.tsx:65-70`). Test "Hide My Email". The league name suggestion falls back to the first part of the email when there is no name (`app/src/league/LeagueTab.tsx:13-14`). With a hidden email that would be a random relay string, so check what the join screen suggests.

### API, deletion and store forms

V16. Add the app's web view origin to the API's `AllowedOrigins` and redeploy (`infra/polymind-api/template.yaml:14-16`). Confirm the iOS origin in the web view's console first.
V17. Build account deletion with Apple token revocation (Blockers 1 and 3). Firebase's steps: sign in again, revoke with the authorization code, delete the Firebase user and its data. Add a public deletion web page.
V18. Redo the store forms. App Privacy: switch to the version 2 labels in `data-safety.md`. Listing: add the sign-in paragraph from `listing.md`. Privacy policy: publish the version 2 text. App Review Information: Apple says to give a demo account if the app includes a login. Options: a test Google account's email and password in the sign-in fields, or a note that Sign in with Apple works with the reviewer's own Apple Account. Say where sign-in is (Settings), where account deletion is (Settings, Your data), and how league names are controlled.
V19. Make sure the back end is on during review: the API and Firebase. Apple's guideline 2.1 says "turn on your back-end service". On TestFlight, test Google sign-in, Apple sign-in, sync, join and leave the league, and delete account.

### Founder questions for version 2 only

Dropped from the version 1 list because they only matter with sign-in:

1. Who builds account deletion with Apple token revocation, and by when?
2. What is the public address of the account deletion page?
3. Which demo account goes to App Review?
