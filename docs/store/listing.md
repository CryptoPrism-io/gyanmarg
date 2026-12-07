# Polymind store listing

> **Update, 7 Dec 2026. This replaces any line below that says the iOS app is unbuilt or untested.**
> - The iOS app builds for the simulator with no errors and passes 23 of 23 scripted checks on an iPhone 18 Pro simulator (iOS 27.2). Results: `evidence/ios/results.json`.
> - Not checked on iPhone: the share sheet (iOS opens it only on a real tap) and reading with the network cut (the simulator cannot cut it).
> - The project is iPhone only (`TARGETED_DEVICE_FAMILY = 1`), so no iPad screenshots are needed.
> - iPhone screenshots exist at 1206 x 2622 and 1320 x 2868, with no alpha channel: `screenshots/app-store-iphone/`.
> - With sign-in off, the sign-in plugin is built without its SDKs on both platforms. The iOS build fetches no Facebook or Google package, and the Android release declares the internet permission only.
> - Still not done: an archive signed for the App Store. That needs the paid Apple Developer account.


Draft copy for Google Play and the Apple App Store. Every number comes from the repo. Each source is named beside it. Character counts were measured with a script on 2026-12-06, after the version 1 edit.

Paths are relative to the worktree root.

## Version 1 decision

Version 1 of the mobile app ships without sign-in. It has no account, no sync and no weekly league. This copy promises none of them. See `README.md` in this folder.

When sign-in is turned on in a later version, add the sign-in paragraph back. It is kept at the end of this file under "Version 2".

## Facts used and where they come from

| Fact | Source |
|---|---|
| 72 readable modules, 5,173 lessons | `CLAUDE.md:7`. Recounted from `app/src/data/pathway-titles.generated.ts` filtered by `isAvailable: true` in `app/src/data/modules.ts`. The count matched: 72 modules, 5,173 lessons. |
| The titles index holds 76 modules and 5,397 lessons in total | Same recount. 4 modules are not readable yet. Do not use these larger numbers in the listing. |
| 9 reading modes and their names | `CLAUDE.md` (Layout, `src/reader/`). All nine showed a lesson in the Android app (`docs/store/evidence/android/results.json`). |
| 14 categories and their names | `CLAUDE.md:138` |
| 5 palettes | `app/src/state/migrate.ts:71` |
| 3 reading typefaces | `CLAUDE.md` (Design System, Typography) |
| 86 badges | `CLAUDE.md` (Gamification) |
| Lessons are inside the app and read with no network | Measured on the Android emulator: "a lesson never opened before reads in airplane mode" (`results.json`). Not measured on iOS. |
| Listen works in the Android app | Measured: the phone had voices and a sentence was spoken to the end (`results.json`). It uses the phone's own speech engine through a plugin (`app/src/native/shims.ts:38-41`). |
| No sign-in in this build | `isSyncConfigured` is false when the Firebase values and the API address are left out (`app/src/sync/session.ts:25-27`). They are commented out in `app/.env.mobile.local`. Measured: "sign-in is hidden in the v1 build" (`results.json`). |
| No ads, no payments, no push | `app/package.json` has no ad, billing or push package. But see the note on the advertising ID below. |
| Publisher name and address | `app/src/screens/PrivacyPolicy.tsx:22` |
| App ID `com.trinetry.polymind`, version 0.1.0 | `app/capacitor.config.ts:4`, `app/android/app/build.gradle:19-22` |

Note: `CLAUDE.md` also has a stale heading that says "76 modules, 37 available". The generated index says 72 are readable. Use 72.

Note on the advertising ID. The copy says "No ads". That is true of what the app does. But the built Android release still declares the advertising ID permission, because the unused sign-in plugin pulls in the Facebook SDK. See `data-safety.md`, open item 1. Fix that before you publish a "No ads" claim next to a manifest that asks for an advertising ID.

## App name

| Store | Text | Count | Limit |
|---|---|---|---|
| Google Play | `Polymind` | 8 | 30 |
| App Store | `Polymind` | 8 | 30 (2 minimum) |
| Longer option for either store | `Polymind: Short Lessons` | 23 | 30 |

NEEDS FOUNDER INPUT: Is the name "Polymind" free to use on both stores and clear of trademarks? The repo cannot answer this. Search both stores and a trademark register before you reserve the name.

## Google Play short description (max 80)

Primary, 76 characters:

```
5,173 short lessons in 72 modules. Read as cards, pages or one long article.
```

Alternative, 78 characters:

```
Read 72 modules of short lessons as cards or pages. No ads, no account needed.
```

## Google Play full description (max 4,000)

2237 characters.

```
Polymind is a free reading app of short lessons. It has 72 modules and 5,173 lessons. You open the Library, pick a module, read a lesson, and go on to the next one.

WHAT YOU CAN READ
Lessons are grouped into 14 categories: Mind & Performance, Technology & Code, Wealth & Power, Finance & Markets, Spirit & Body, Synthesis & Mastery, Science & Universe, Creative Arts, Strategy & Systems, History & Culture, Practical Mastery, Relationships & Society, Ancient Wisdom and Bharat Wisdom.

Each module has levels. Each level has a set of short lessons. Each lesson has one key takeaway.

NINE WAYS TO READ
Pick the layout that suits you. You can switch in the middle of a lesson and keep your place.
- Reels: one card at a time
- Book pages
- Article: the whole lesson as one page
- Feed
- Stories
- Focus
- Listen: the lesson read aloud by your phone's voice
- Speed read: one word at a time
- Read twice

READ WITHOUT A NETWORK
Every lesson is inside the app. You can read on a plane or with no signal.

MAKE IT COMFORTABLE
- Five colour palettes: Sepia, a light blue-on-paper palette, Night, and high contrast dark and light
- Night can switch on by itself after sunset
- Three reading typefaces: Lexend, Atkinson Hyperlegible and Newsreader
- Text size, line height, letter spacing and line width controls
- A reading ruler and an option to reduce motion

KEEP TRACK
- The You page shows your reading time, streak, calendar and the modes you use
- Things to remember: the takeaways from lessons you read, and the cards you starred
- XP, levels, a daily streak and 86 badges. They are quiet numbers. You can hide them in Settings.
- Nothing interrupts the next lesson. There are no pop-ups and no locked lessons.

SHARE
Make a share image of a quote, a badge, your streak or your week. The image is drawn on your phone. You choose where to send it.

NO ACCOUNT
There is no sign-in. Your progress is kept on your phone and is not sent to us. You can export a backup file from Settings.

WHAT POLYMIND DOES NOT HAVE
- No ads
- No payments or subscriptions
- No push notifications

Lessons are for general learning. They are not medical, financial, legal or psychological advice.

Polymind is made by Trinetry Infotech Pvt Ltd, Pune, India.
```

## App Store subtitle (max 30)

Primary, 28 characters:

```
Short lessons, read as cards
```

Alternative, 26 characters:

```
Big ideas in short lessons
```

## App Store promotional text (max 170)

168 characters.

```
72 modules and 5,173 short lessons on philosophy, psychology, science, money and history. Read them as cards, book pages or one long article. No ads. No account needed.
```

## App Store description (max 4,000)

Use the same text as the Google Play full description above. It is 2237 characters. It is plain text with line breaks, which is what App Store Connect accepts.

The iOS app has not been built or run yet. Before you paste this text into App Store Connect, confirm on an iPhone that lessons read with no network and that Listen speaks. If either fails on iOS, remove that line from the App Store copy only.

## App Store keywords (max 100 bytes, comma separated)

100 bytes.

```
reading,lessons,philosophy,psychology,stoicism,history,science,gita,books,ideas,speed reading,habits
```

Rules checked on Apple's page: each keyword is longer than two characters, and the app name and company name are not repeated.

## What was checked in the Android app, and what was not

Checked on an Android emulator by a separate test run. Results are in `docs/store/evidence/android/results.json`.

| Claim in the copy | Status |
|---|---|
| Nine reading modes | Passed. Each mode showed the lesson. |
| Listen reads aloud | Passed. A sentence was spoken to the end, and Play read on from sentence to sentence. |
| Read without a network | Passed. A lesson never opened before read with the network cut. Library covers loaded from the app. |
| Share image | Passed. Share opened the phone's share sheet. |
| No sign-in | Passed. Sign-in was hidden. |
| Export a backup file | Export goes through the share sheet (`app/src/lib/saveFile.ts:7-13`, `app/src/screens/settings/Data.tsx:124-130`). The test run has no line for it by name. |
| Import a backup file | Not tested in the app. This is why the copy says "export" only. Add "and import it later" after a test on a phone. |

Still open before you publish this copy:

1. The You page still has a League tab in the version 1 build. The tab list is fixed (`app/src/screens/You.tsx:28-34`). With sign-in off the tab shows one line: "Leagues need sign-in, which this copy of Polymind does not have." (`app/src/league/LeagueTab.tsx:374`). The listing does not mention a league. A reviewer who opens that tab will see a feature that cannot be used. Hide the tab in the mobile build, or accept the line. NEEDS FOUNDER INPUT: Hide the League tab in version 1, or keep it with that line?
2. The in-app Privacy and Terms pages still describe sign-in, sync and the League (`app/src/screens/PrivacyPolicy.tsx:57-84`, `app/src/screens/TermsOfService.tsx:48`, `:65-78`). They do not match a build with no sign-in. See `privacy-policy-draft.md`.
3. Nothing in this copy has been checked on iOS.

## Category suggestions

| Store | Primary | Second choice |
|---|---|---|
| Google Play | Education | Books & Reference |
| App Store | Education | Books (secondary category) |

Reason: the app is a library of lessons to read. It has no courses with grades and no teacher features. Education fits the content. Books & Reference fits the reading format. This is a judgment, not a rule.

## Content rating notes

Both stores ask a questionnaire. Answer it from these facts. They are for version 1.

| Question area | Fact | Source |
|---|---|---|
| Ads | None shown. No ad package. | `app/package.json`, `app/src/screens/PrivacyPolicy.tsx:108` |
| Purchases | None | `app/src/screens/TermsOfService.tsx:57-60` |
| Location | Not used. No location permission in the source manifest or in the merged release manifest. | `app/android/app/src/main/AndroidManifest.xml:41` (INTERNET only in the source) |
| Users see each other | No. There is no account, no league and no chat in version 1. | `app/src/sync/session.ts:25-27`, `app/src/league/session.ts:66` |
| User text shown to others | None inside the app. A reader can type a first name. It appears only on share images and in share links that the reader sends. | `app/src/share/invite.ts:61-65` |
| Unrestricted web access | No in-app browser. Outside links open in the system browser. Measured in `results.json`. | `app/src/native/setup.ts:15-34` |
| Gambling, violence, sexual content in the app's own features | None in features. Lesson text needs a human check. See below. | |
| Children | The policy says the app is not directed at children under 13. | `app/src/screens/PrivacyPolicy.tsx:159` |

NEEDS FOUNDER INPUT:

1. What target age group will you declare on Google Play? The in-app policy says "not directed at children under 13". If you pick any group under 13, the Families policy applies. Picking 13 and over, or 18 and over, avoids that.
2. Do any lessons hold mature material? Module titles include "Dating & Attraction", "Shiv Sutras & Tantra", "Mythology", and the categories "Finance & Markets" and "Spirit & Body" (`app/src/data/modules.ts`). Nobody has reviewed 5,173 lessons for sexual content, violence, drug references, or health and money advice. The rating answers depend on that review.
3. Do any lessons give health or medical guidance? Google Play has a Health apps declaration. The answer depends on the lesson text.

## Version 2: when sign-in is turned on

Do not use this text in version 1.

Paragraph to add back under the account heading, once sync and the league work in the app:

```
Signing in is optional. If you sign in, your progress syncs between your devices. Signed-in readers can also join a weekly league of up to 30 readers. The league shows the display name you choose and your XP for the week.
```

Facts for that paragraph: a league holds up to 30 readers (`infra/polymind-api/src/league.mjs:15`). Members see each other's chosen display name and weekly XP (`league.mjs:294`). A league name is 2 to 24 characters and cannot hold a link or an `@` sign (`league.mjs:83-92`). There is no profanity filter and no report button.

Content rating changes in version 2: "Users see each other" becomes yes, in a small way.

NEEDS FOUNDER INPUT, version 2 only: Does the league need a way to report a bad display name? There is none today. App reviewers may ask how you moderate names shown to other users.
