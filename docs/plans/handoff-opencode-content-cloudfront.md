# Handoff Spec for Opencode: Content Packaging & CloudFront CDN Loading Strategy

**Owner:** Opencode  
**Collaborator:** Antigravity (owns `packages/core/src/store/` & `mobile/src/services/sync/` — do not modify store/sync internals)  
**Target Directory:** `mobile/src/services/content/`, `packages/core/src/content/` (shared helpers if needed), and CDN packaging scripts  
**Status:** Ready for Implementation  

---

## 1. AWS Environment & Mandatory Approval Rule

- **Logged-in Local AWS IAM Identity:**
  - **IAM User ARN:** `arn:aws:iam::405633560616:user/pranav`
  - **AWS Account ID:** `405633560616`
  - **Region:** `us-east-1`
- **Existing Production CDN & S3 Resources (LIVE WEB PRODUCTION DEPENDS ON THESE — DO NOT BREAK):**
  - **S3 Bucket:** `gyanmarg-prod`
  - **CloudFront Distribution ID:** `E1XLQPBNNEVOB8`
  - **CloudFront Origin URL:** `https://d38xyhaonwcjz3.cloudfront.net/`
- **CRITICAL GOVERNANCE RULE:**
  - **Any irreversible or production-affecting AWS action MUST be explicitly approved by the user (`pranav`) before execution.**
  - Examples requiring explicit user approval before running:
    - Uploading, overwriting, or deleting objects in `s3://gyanmarg-prod` (especially anything touching existing web paths or `--delete` flags)
    - Creating CloudFront invalidations (`aws cloudfront create-invalidation`)
    - Modifying S3 bucket policies, CORS rules, or CloudFront cache/origin request policies
    - Creating new S3 buckets, IAM policies, or Lambda functions
  - **Read-only AWS inspection** (e.g., `aws s3 ls`, `aws cloudfront get-distribution`) is safe for discovery, but **stop and ask the user for approval** before any write/mutation on AWS.

---

## 2. Problem Statement & Constraints

In the web app (`app/`):
- `app/src/assets/` is **~111 MB** (839 `.webp` module and level images).
- `app/src/data/` is **~30 MB** (76 modules in `modules.ts`, 37 available with full `PathwayLevel[]` / `PathwayLesson[]` TypeScript files, plus flashcards).
- Bundling 141 MB of static assets + TS data directly into the React Native binary would bloat the iOS/Android install size, slow down Metro bundling, and hurt store conversion.
- **Tradeoff confirmed by user:** The mobile app is **100% free and fully unlocked at launch** (no payment gating / Razorpay / IAP checks needed in content access).

---

## 3. Target Architecture

### 3.1 What Ships Inside the App Binary (Tiny, Instant Cold Start)
1. **Lightweight Module Catalog (`modules-index.json`):**
   - Module metadata only: `id`, `title`, `subtitle`, `category`, `isAvailable`, `levelCount`, `lessonCount`, `estimatedMinutes`, `imageKey` (NO full lesson markdown).
   - Size target: `< 150 KB` — renders the `Explore` and `Dashboard` screens immediately offline on first launch.
2. **Image URL Resolver (`mobile/src/services/content/imageResolver.ts`):**
   - Replaces static `import ... from '@/assets/...'` in `app/src/lib/moduleImages.ts`.
   - Maps `moduleId` and `levelId` deterministically to CloudFront URLs under `https://d38xyhaonwcjz3.cloudfront.net/` (e.g., `mobile-assets/images/modules/module-{id}.webp` and `mobile-assets/images/levels/level-{prefix}-{n}.webp`) with fallback to module image -> default image.
   - Uses **`expo-image`** (`cachePolicy="disk"`) for automatic disk + memory caching and smooth blurhash/placeholder transitions.

### 3.2 On-Demand Content Loading + Offline Caching (`mobile/src/services/content/`)
1. **Build-Time Content Exporter Script (e.g., `scripts/export-mobile-content.ts`):**
   - Compiles each available module in `app/src/data/pathways/{module-id}.ts` into a clean, versioned JSON payload:
     - `mobile-content/v1/catalog.json`
     - `mobile-content/v1/modules/{module-id}.json` (levels + lessons + quizzes)
     - `mobile-content/v1/flashcards/{module-id}.json` (or `flashcards.json` chunked)
   - Generates a `manifest.json` with SHA-256 content hashes + byte sizes for cache invalidation.
2. **Mobile Content Loader (`contentLoader.ts`):**
   - Fetches `catalog.json` / `modules/{module-id}.json` from CloudFront (`POLYMIND_CONFIG.assetCdnBaseUrl`).
   - Persists downloaded module JSONs locally (using `expo-file-system` / `AsyncStorage` or `expo-sqlite`) so once a user opens or "Downloads for Offline" a module, it works **100% offline** on flights/commutes.
   - **Pre-fetch strategy:** When a user opens a module or marks it as favorite, pre-fetch its level images via `Image.prefetch()` and cache its module JSON.
   - **In-flight deduplication:** Ensure concurrent requests for the same `moduleId` share a single promise.

### 3.3 Coordination Boundaries with Antigravity
- **Shared types:** Import `PathwayLesson`, `PathwayLevel` from `@polymind/core` (`packages/core/src/types/index.ts`).
- **Base shell:** Wire `Explore` (`mobile/app/(tabs)/explore.tsx`) and a new module/lesson reader route (`mobile/app/module/[id].tsx`, `mobile/app/lesson/[id].tsx`) using `PolymindTheme` from `mobile/constants/Theme.ts`.
- **Completion callback:** When a user completes a lesson or quiz in the reader, call the progress/XP actions exposed by Antigravity's store (`mobile/src/services/sync/`).
- **Do not touch:** `app/.github/workflows/deploy.yml` or existing web `app/src/` build paths.

---

## 4. Deliverables for Opencode

1. **Content Export Script** that converts `app/src/data/modules.ts` + `app/src/data/pathways/*.ts` into versioned `mobile-content/v1/*.json` + `manifest.json` locally (dry-run/local output first).
2. **User Approval Gate:** Present the exact S3 prefix (`s3://gyanmarg-prod/mobile-content/v1/` and `s3://gyanmarg-prod/mobile-assets/`), file count, total MB, and `aws s3 sync` command (additive, NO `--delete`) to the user for approval before uploading anything to AWS.
3. **`mobile/src/services/content/` Implementation:**
   - `imageResolver.ts` (CloudFront URL mapping + `expo-image` helpers)
   - `contentLoader.ts` (fetch + local disk/AsyncStorage cache + offline fallback + manifest version check)
   - `index.ts` (clean public API for UI screens)
4. **UI Integration:** Populate `Explore` screen (`mobile/app/(tabs)/explore.tsx`) with the module catalog and `Module Detail` / `Lesson Reader` screens with cached offline support.
5. **Verification:** `npm run typecheck:mobile` passes with 0 errors, and a module loads from CloudFront + renders offline after first load.
