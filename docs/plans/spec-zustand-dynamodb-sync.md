# Spec Plan: Shared Zustand Stores & DynamoDB / Firebase Sync

**Owner:** Antigravity  
**Status:** Ready for Implementation  
**Scope:** `packages/core/src/store/`, `mobile/src/services/sync/`, `packages/core/src/types/`  
**Out of Scope:** Module/lesson content packaging & CloudFront CDN loading (owned by Opencode — see `docs/plans/handoff-opencode-content-cloudfront.md`), payment/Razorpay integration (deferred; app is 100% free & unlocked at launch).

---

## 1. AWS & Governance Guardrails

- **Logged-in AWS Identity:** `arn:aws:iam::405633560616:user/pranav` (Account `405633560616`, Region `us-east-1`).
- **Mandatory Approval Rule:** **No irreversible AWS action** may be executed without explicit user approval first. This includes:
  - Deploying or modifying CloudFormation stack `polymind-api` (`infra/polymind-api/template.yaml`)
  - Modifying DynamoDB tables (`polymind-users`, `polymind-beta-users`), deletion protection, or PITR settings
  - Creating/modifying IAM users, roles, or policies
  - Deleting or overwriting user records in DynamoDB

---

## 2. Current State Analysis

1. **Web Stores (`app/src/store/`):**
   - `userStore.ts` (`gyanmarg-user`) — profile, onboarding, settings, `favoriteModules`, `pendingAchievement`
   - `progressStore.ts` (`gyanmarg-progress`) — XP, level (`500 XP/level`), `completedLessons`, achievements, streaks, `streakFreezes`, bookmarks, starred cards, weekly challenges, `pendingLevelUp`
   - `spacedRepetitionStore.ts` (`gyanmarg-spaced-repetition-v3`) — SM-2 algorithm (`unlockedCards`, `reviewHistory`, `easeFactor`, `intervals`)
   - `gameStore.ts` (`gyanmarg-games`) — post-lesson mini-game scores, `totalGamesPlayed`, `totalGameXP`
   - `firebaseSync.ts` — debounced sync wrapper (`initializeSync`, `triggerSync`, `withFirebaseSync`)
2. **Backend (`infra/polymind-api/`):**
   - **Endpoint:** `https://dqr544m5uud7tam2f4kawetwsu0xguno.lambda-url.us-east-1.on.aws`
   - **Auth:** Firebase ID token in `Authorization: Bearer <idToken>` (project `social-data-pipeline-and-push`)
   - **Storage:** DynamoDB `polymind-users` (one item per `uid`, gzipped JSON `doc`, optimistic `version` integer)
   - **Routes:** `GET /users/me`, `POST /users/me`, `PATCH /users/me`, `PUT /beta-users/me`

---

## 3. Target Architecture

### 3.1 Platform-Agnostic Store Factories (`packages/core/src/store/`)
Extract store state + actions into factory functions that accept a Zustand `StateStorage` adapter:

- `createUserStore(storage: StateStorage, onMutate?: () => void)`
- `createProgressStore(storage: StateStorage, onMutate?: () => void)`
- `createSpacedRepetitionStore(storage: StateStorage, onMutate?: () => void)`
- `createGameStore(storage: StateStorage, onMutate?: () => void)`

**Storage Adapters:**
- **Web (`app/`):** `localStorage` (preserves existing `gyanmarg-*` keys; web can migrate incrementally without breaking production).
- **Mobile (`mobile/`):** `AsyncStorage` (`@react-native-async-storage/async-storage`) wrapped via `createJSONStorage(() => AsyncStorage)` so it works in both Expo Go and EAS Dev/Prod builds.

### 3.2 Firebase Auth on Mobile (`mobile/src/services/sync/auth.ts`)
- Initialize Firebase App with `initializeAuth` + `getReactNativePersistence(AsyncStorage)` so auth sessions survive app restarts.
- Support:
  - Guest / local-first mode (full app usable offline before sign-in)
  - Google Sign-In (and Apple Sign-In for iOS App Store compliance)
- Expose `getIdToken(forceRefresh?: boolean)` for `PolymindApiClient`.

### 3.3 DynamoDB Sync Engine (`mobile/src/services/sync/polymindSync.ts`)
Replaces direct browser-to-Firestore writes with the existing `polymind-api`:
1. **Hydration on Sign-In (`GET /users/me`):**
   - Fetch remote `{ doc, version }` from `polymind-api`.
   - If `404` (new user): `POST /users/me` with current local store snapshot.
   - If `200`: merge remote `doc` with local state using deterministic conflict resolution:
     - `completedLessons` / `achievements` / `bookmarks` / `unlockedCards`: **set union**
     - `xp` / `totalXP` / `longestStreak` / `totalReviews`: **Math.max**
     - `profile` / `settings`: **latest `updatedAt` timestamp wins**
     - `spacedRepetition`: per-card merge by latest `lastReviewedAt`
2. **Debounced Background Push (`PATCH /users/me`):**
   - Debounce `2000ms` after any store mutation when authenticated.
   - Send `{ doc, expectedVersion }` for optimistic concurrency.
   - On `409 Conflict`: re-fetch `GET /users/me`, run deterministic merge, and retry once.
3. **Offline Queue & AppState Flush:**
   - Track `isDirty: boolean` + `lastSyncedAt` in a lightweight sync metadata store.
   - Flush pending sync on `AppState` transition (`active` -> `background`) and when network connectivity returns.
4. **Account Deletion (Store Compliance):**
   - Provide `deleteAccount()` flow in Profile/Settings that clears local AsyncStorage, requests account/user-doc deletion, and signs out of Firebase Auth.

---

## 4. Verification Plan
- Unit tests in `packages/core` for SM-2 calculations, XP/leveling, and deterministic merge/conflict resolution (`409` retry + union/max rules).
- `npm run typecheck:core` and `npm run typecheck:mobile` pass with 0 errors.
- Manual verification on Expo Go / EAS dev build: offline lesson completion -> sign in -> `GET/PATCH /users/me` round-trip -> reload app and verify state persistence.
