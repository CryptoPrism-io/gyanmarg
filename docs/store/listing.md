# Polymind store listing

Draft copy for Google Play and the Apple App Store. Every number comes from the repo. Each source is named beside it. Character counts were measured with a script on 2026-12-06.

Paths are relative to the worktree root.

## Facts used and where they come from

| Fact | Source |
|---|---|
| 72 readable modules, 5,173 lessons | `CLAUDE.md:7`. Recounted from `app/src/data/pathway-titles.generated.ts` filtered by `isAvailable: true` in `app/src/data/modules.ts`. The count matched: 72 modules, 5,173 lessons. |
| The titles index holds 76 modules and 5,397 lessons in total | Same recount. 4 modules are not readable yet. Do not use these larger numbers in the listing. |
| 9 reading modes and their names | `CLAUDE.md` (Layout, `src/reader/`) |
| 14 categories and their names | `CLAUDE.md:138` |
| 5 palettes | `app/src/state/migrate.ts:71` |
| 3 reading typefaces | `CLAUDE.md` (Design System, Typography) |
| 86 badges | `CLAUDE.md` (Gamification) |
| League of up to 30 readers | `infra/polymind-api/src/league.mjs:15` |
| No ads, no payments, no push | `app/package.json` has no ad, billing or push package. `app/android/app/src/main/AndroidManifest.xml:34` asks for the INTERNET permission only. |
| Publisher name and address | `app/src/screens/PrivacyPolicy.tsx:22` |
| App ID `com.trinetry.polymind` | `app/capacitor.config.ts:4` |

Note: `CLAUDE.md` also has a stale heading that says "76 modules, 37 available". The generated index says 72 are readable. Use 72.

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

2349 characters.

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
- Listen: the lesson read aloud by your device's voice
- Speed read: one word at a time
- Read twice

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
Make a share image of a quote, a badge, your streak or your week. The image is drawn on your device.

NO ACCOUNT NEEDED
You can read every lesson without signing in. Your progress stays on your device. You can export a backup file and import it later.

Signing in is optional. If you sign in, your progress syncs between your devices. Signed-in readers can also join a weekly league of up to 30 readers. The league shows the display name you choose and your XP for the week.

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

Use the same text as the Google Play full description above. It is 2349 characters. It is plain text with line breaks, which is what App Store Connect accepts.

## App Store keywords (max 100 bytes, comma separated)

100 bytes.

```
reading,lessons,philosophy,psychology,stoicism,history,science,gita,books,ideas,speed reading,habits
```

Rules checked on Apple's page: each keyword is longer than two characters, and the app name and company name are not repeated.

## Things to check on a real device before you publish this copy

These lines describe features that exist in the web app. Nobody has confirmed them inside the Capacitor app yet.

1. Listen mode. It uses the browser speech engine (`app/src/reader/Listen.tsx:67`). Android web views often have no speech engine. This is a guess from general knowledge, not a test. If Listen does not speak in the Android app, change "Nine ways to read" to eight on Play and remove the Listen line.
2. Export backup and Import backup. Export uses a download link (`app/src/screens/settings/Data.tsx:129-133`). A web view may ignore it. If it fails in the app, remove the backup sentence.
3. Share image. It uses the web share API (`app/src/share/ShareSheet.tsx:44-46`, `:235`). Check that the share sheet opens in the app.
4. Reading with no network. The mobile build packs the web build into the app (`app/package.json:9`, `app/capacitor.config.ts:6`). The copy does not claim offline reading. Add it only after a test in flight mode.
5. Sync and league. They do not work in the app today. See the CORS blocker in `data-safety.md`. If you ship before the fix, remove the two sign-in sentences.

## Category suggestions

| Store | Primary | Second choice |
|---|---|---|
| Google Play | Education | Books & Reference |
| App Store | Education | Books (secondary category) |

Reason: the app is a library of lessons to read. It has no courses with grades and no teacher features. Education fits the content. Books & Reference fits the reading format. This is a judgment, not a rule.

## Content rating notes

Both stores ask a questionnaire. Answer it from these facts.

| Question area | Fact | Source |
|---|---|---|
| Ads | None | `app/package.json`, `app/src/screens/PrivacyPolicy.tsx:108` |
| Purchases | None | `app/src/screens/TermsOfService.tsx:57-60` |
| Location | Not used | `AndroidManifest.xml:34` (INTERNET only) |
| Users see each other | Yes, in a small way. League members see each other's chosen display name and weekly XP. There is no chat and no messaging. | `infra/polymind-api/src/league.mjs:294` |
| Controls on user text | A league name is 2 to 24 characters and cannot hold a link or an `@` sign. There is no profanity filter and no report button. | `infra/polymind-api/src/league.mjs:83-92` |
| Unrestricted web access | No in-app browser. Outside links open in the system browser. | `app/src/native/setup.ts` (`openOutside`) |
| Gambling, violence, sexual content in the app's own features | None in features. Lesson text needs a human check. See below. | |
| Children | The policy says the app is not directed at children under 13. | `app/src/screens/PrivacyPolicy.tsx:159` |

NEEDS FOUNDER INPUT:

1. What target age group will you declare on Google Play? The in-app policy says "not directed at children under 13". If you pick any group under 13, the Families policy applies. Picking 13 and over, or 18 and over, avoids that.
2. Do any lessons hold mature material? Module titles include "Dating & Attraction", "Shiv Sutras & Tantra", "Mythology", and the categories "Finance & Markets" and "Spirit & Body" (`app/src/data/modules.ts`). Nobody has reviewed 5,173 lessons for sexual content, violence, drug references, or health and money advice. The rating answers depend on that review.
3. Do any lessons give health or medical guidance? Google Play has a Health apps declaration. The answer depends on the lesson text.
4. Does the league need a way to report a bad display name? There is none today. App reviewers may ask how you moderate names shown to other users.
