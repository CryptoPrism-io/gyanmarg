# Apple App Store submission checklist for Polymind

From account creation to release. Bundle ID `com.trinetry.polymind` (`app/capacitor.config.ts:4`). Paths are relative to the worktree root.

Store rules below were read on the official Apple pages on 2026-12-06. Each rule has its link. Rules change. Read the page again on the day you submit.

## State of the iOS app today

- There is no `app/ios` folder. The iOS project has not been created. `@capacitor/ios` is installed (`app/package.json`).
- The plugin README says Capacitor 9 needs iOS 16 or later and Xcode 27 (`app/node_modules/@capgo/capacitor-social-login/README.md:79`). You need a Mac with that Xcode.
- Sign in with Apple is written but off. It shows only when `VITE_APPLE_SIGNIN=1` and the platform is iOS (`app/src/native/platform.ts:13`).

## Stop first: open blockers

Details and evidence are in `data-safety.md`.

1. No account deletion in the app. Apple's guideline 5.1.1(v): "If your app supports account creation, you must also offer account deletion within the app." An email request does not pass. (https://developer.apple.com/support/offering-account-deletion-in-your-app/)
2. Sign in with Apple must be on. Guideline 4.8 says an app that uses a login such as Google Sign-In "must also offer as an equivalent option another login service" that limits data to name and email and lets users keep their email private. Sign in with Apple meets that. (https://developer.apple.com/app-store/review/guidelines/)
3. With Sign in with Apple, account deletion must also revoke the Apple token. Firebase's guide says to ask the user to sign in again, revoke the token, then delete the account. (https://firebase.google.com/docs/auth/ios/apple) This is not built.
4. Sync and league calls are blocked by CORS from the app's web view. Measured on 2026-12-06.
5. Risk, not a hard block: guideline 4.2 says an app "should include features, content, and UI that elevate it beyond a repackaged website". Polymind is the web app in a web view. Reviewers may raise this. Points in its favour that the code supports: lessons are packed inside the app (`app/package.json:9`), native sign-in sheet (`app/src/sync/nativeSignIn.ts`), native splash and status bar (`app/src/native/setup.ts`). Whether that is enough is Apple's call. This is a guess.

## A. Developer account

1. Enroll in the Apple Developer Program. It costs 99 USD per membership year. (https://developer.apple.com/programs/enroll/)
2. Enroll as an organization so the store shows "Trinetry Infotech Pvt Ltd" as seller. Apple then requires: a legal entity, a D-U-N-S Number, a work email on the organization's domain, a public working website on that domain, and a person with authority to sign for the company. Individual enrollment shows your personal legal name as the seller. (same page)
   NEEDS FOUNDER INPUT: Individual or organization? Does Trinetry Infotech have a D-U-N-S number? Is there a public company website on the `trinetryinfotech.com` domain?
3. Turn on two-factor authentication for the Apple Account. (same page)
4. Accept the Apple Developer Program License Agreement and pay.
5. In App Store Connect, Business, sign the free apps agreement. The wording of this step is from general knowledge.

## B. Create the iOS project

6. On a Mac, from `app/`: `npx cap add ios`. This creates `app/ios`. Then `npm run build:mobile` to build and sync (`app/package.json:9`).
7. Open `app/ios/App` in Xcode. Set the Team. Check the bundle identifier is `com.trinetry.polymind`. The bundle ID cannot be changed after you upload a build. (https://developer.apple.com/help/app-store-connect/reference/app-information/app-information)
8. Set Version to `1.0.0` and Build to `1`, to match Android (`app/android/app/build.gradle`).
9. Generate icons and splash from `app/resources` with `@capacitor/assets`, which is installed (`app/package.json`). The App Store icon must have no transparency. `app/resources/icon-only.png` is RGBA today, so check the generated 1024 px icon is opaque. The no-transparency rule is from general knowledge.
10. Decide iPhone only or iPhone and iPad. If the app runs on iPad, 13-inch iPad screenshots are required. See step 31.
    NEEDS FOUNDER INPUT: iPhone only, or iPad too?

## C. Signing

11. Apple Developer, Certificates, Identifiers and Profiles, Identifiers: register the App ID `com.trinetry.polymind`.
12. On that App ID, enable the capability "Sign In with Apple".
13. In Xcode, Signing and Capabilities: turn on "Automatically manage signing". Add the capability "Sign in with Apple". Xcode creates the certificate and provisioning profile.
14. If you sign by hand instead: create an Apple Distribution certificate and an App Store provisioning profile for the App ID, and select them in Xcode. This step is from general knowledge.

## D. Firebase and Google Cloud console for native Google sign-in on iOS

The Firebase project is `social-data-pipeline-and-push` (`infra/polymind-api/template.yaml:11-13`). Use the same project as the web and Android apps.

15. Firebase console, Project settings, General, Your apps: add an iOS app with bundle ID `com.trinetry.polymind`.
16. Download `GoogleService-Info.plist`. You need two values from it: `CLIENT_ID` and `REVERSED_CLIENT_ID`. The app does not need the file itself at run time, because it starts Firebase from `VITE_FIREBASE_*` values (`app/src/sync/firebase.ts:13-20`).
17. Put `CLIENT_ID` in `app/.env.mobile.local` as `VITE_GOOGLE_IOS_CLIENT_ID=<ios client id>` (`app/.env.example:23-24`, read at `app/src/sync/nativeSignIn.ts:15`).
18. Keep `VITE_GOOGLE_WEB_CLIENT_ID=<web client id>` in the same file. It is the OAuth client of type "Web application" in Google Cloud console, Credentials (`app/.env.example:20-22`). Both platforms ask for tokens against it.
19. Add the reversed client ID as a URL scheme. In Xcode, target, Info, URL Types, add one with URL Schemes set to the `REVERSED_CLIENT_ID` value. It looks like `com.googleusercontent.apps.<numbers>`. This writes `CFBundleURLTypes` in `ios/App/App/Info.plist`. Google's sign-in returns to the app through this scheme.
20. Read the plugin's Google setup guide for any other `Info.plist` key or `AppDelegate` change it needs for version 9.0.1. The README links to it (`app/node_modules/@capgo/capacitor-social-login/README.md:468`). That guide was not opened today, so steps 19 and 20 are unverified beyond the README.
21. Firebase console, Authentication, Sign-in method: confirm Google is enabled.

## E. Sign in with Apple

Steps from Firebase's guide, read 2026-12-06: https://firebase.google.com/docs/auth/ios/apple

22. Apple Developer: the App ID has "Sign In with Apple" enabled (step 12).
23. Apple Developer, Identifiers: create a Services ID. Associate it with the app. Register the return URL `https://<firebase-project-id>.firebaseapp.com/__/auth/handler`. Note the Services ID.
    Check the exact host against `VITE_FIREBASE_AUTH_DOMAIN` in your env file.
24. Apple Developer, Keys: create a "Sign in with Apple" private key. Save the key file and note the Key ID. Note your Team ID.
25. Firebase console, Authentication, Sign-in method: enable Apple. Enter the Services ID. In "OAuth code flow configuration" enter the Team ID, the Key ID and the private key.
26. Nonce: Firebase requires a fresh random nonce per sign-in. Apple gets its SHA-256 hash and Firebase gets the raw value. The code already does this (`app/src/sync/nativeSignIn.ts:27-32`).
27. Set `VITE_APPLE_SIGNIN=1` in `app/.env.mobile.local` (`app/.env.example:25-26`). The key is already in the file. Check its value.
28. Rebuild and test on a real iPhone: Settings shows both "Sign in with Google" and "Sign in with Apple" (`app/src/screens/settings/Data.tsx:65-70`). Test "Hide My Email". The league name suggestion falls back to the first part of the email when there is no name (`app/src/league/LeagueTab.tsx:13-14`). With a hidden email that would be a random relay string, so check what the join screen suggests.
29. Build account deletion with Apple token revocation (Blocker 3). Firebase's steps: sign in again, revoke with the authorization code, delete the Firebase user and its data.

Also add the app's web view origin to the API's `AllowedOrigins` and redeploy (`infra/polymind-api/template.yaml:14-16`).

## F. App Store Connect record

30. App Store Connect, Apps, New App. Platform iOS. Name `Polymind` (2 to 30 characters). Primary language. Bundle ID `com.trinetry.polymind`. SKU, for example `polymind-ios`. The SKU allows letters, numbers, hyphens, periods and underscores, and cannot be changed later. (https://developer.apple.com/help/app-store-connect/reference/app-information/app-information)
31. Screenshots. Sizes as published on 2026-12-06 at https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications :

| Display | Portrait size in px | Needed? |
|---|---|---|
| iPhone, Dynamic Island (medium) | 1179 x 2556 or 1206 x 2622 | Required: at least one screenshot. |
| iPhone, Face ID (large) | 1284 x 2778 or 1242 x 2688 | Required if the app runs on iPhone and you give no Dynamic Island (large) set. |
| iPhone, Dynamic Island (large) | 1260 x 2736, 1290 x 2796 or 1320 x 2868 | Optional. Giving this set covers the row above. |
| iPad 13-inch | 2064 x 2752 or 2048 x 2732 | Required only if the app runs on iPad. |
| Other iPhone and iPad sizes | See the Apple page | Optional. Apple scales from the larger sets. |

    Landscape is the same numbers swapped. Format: `.jpeg`, `.jpg` or `.png`, with no alpha channel. 1 to 10 screenshots per device size. Take them from the iOS build, not the website.
    NEEDS FOUNDER INPUT: Who makes the screenshots? None exist in the repo.
32. Paste the text from `listing.md`. Limits: subtitle 30 characters, promotional text 170, description 4,000, keywords 100 bytes. (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)
33. Support URL: required. It must lead to real contact information.
    NEEDS FOUNDER INPUT: What is the support page address? None exists in the repo.
34. Privacy Policy URL: required for iOS apps. Use the public link for the text in `privacy-policy-draft.md`.
    NEEDS FOUNDER INPUT: What is the link? Same question as on Play.
35. Copyright: the year and the owner, for example `2026 Trinetry Infotech Pvt Ltd`. Apple adds the symbol.
36. Category: Education. Secondary: Books. Suggestion from `listing.md`.
37. Age rating: fill the questionnaire. Use the facts in `listing.md`. Lesson themes need the content review listed there.
38. Content rights: the form asks if the app has third-party content. Lessons mention books by other authors (`app/src/screens/TermsOfService.tsx:86`).
    NEEDS FOUNDER INPUT: Do lessons quote other authors at length, and do you have the right to use all lesson text and cover art?
39. Price: Free. Choose countries.
    NEEDS FOUNDER INPUT: Which countries?
40. App Privacy: enter the labels from `data-safety.md`. Tracking: No.

## G. Build, test, submit

41. From `app/`: `npm run build:mobile`. Do not run it while another process owns `app/dist`.
42. In Xcode: select "Any iOS Device", Product, Archive. Then Distribute App, App Store Connect, Upload.
43. Answer the export compliance question. The app uses HTTPS only and no custom encryption in the repo code. The exact wording of Apple's question is from general knowledge.
44. TestFlight: add yourself as an internal tester. Install on a real iPhone. Test: first open with no network, each reading mode, Listen, Google sign-in, Apple sign-in, sync, join and leave the league, share an image, delete account, Privacy and Terms links (`app/src/screens/Settings.tsx:123-124`).
45. App Review Information. Sign-in is optional, so a reviewer can use the whole reading app without an account. Apple still says to give a demo account if the app includes a login. Options: a test Google account's email and password in the sign-in fields, or a note that Sign in with Apple works with the reviewer's own Apple Account. Put in the notes: where sign-in is (Settings), where account deletion is (Settings, Your data), that there are no purchases, and how the league names are controlled. Notes can be up to 4,000 bytes. The phone number needs a `+` and country code. (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)
    NEEDS FOUNDER INPUT: Which demo account, contact name and phone number go to App Review?
46. Make sure the back end is on during review: the API and Firebase. Apple's guideline 2.1 says "turn on your back-end service".
47. Select the build on the version page. Choose manual or automatic release. Click Add for Review, then Submit.
48. Answer App Review messages in App Store Connect. A 4.2 rejection is possible (see the risk at the top).
49. After approval, release. Update the in-app Privacy page so it matches the published policy (`app/src/screens/PrivacyPolicy.tsx`).

## All founder questions in this file

1. Individual or organization enrollment? D-U-N-S number? Company website on the company domain?
2. iPhone only, or iPad too?
3. Who makes the screenshots?
4. What is the support URL?
5. What is the public privacy policy link?
6. Do you hold rights to all lesson text and art?
7. Which countries?
8. Which demo account and contact details go to App Review?
