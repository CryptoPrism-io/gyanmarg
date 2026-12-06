// Proves that a reader on the pre-version stores keeps every completed lesson, their XP and their streak
// after this version loads, and that a sync can never shrink the cloud copy.
// Run from app/: node scripts/check-migration.mts
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createServer } = await import(path.join(APP, 'node_modules/vite/dist/node/index.js'));

const disk = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, String(v)),
  removeItem: (k: string) => void disk.delete(k),
};
(globalThis as Record<string, unknown>).window = {};

// The shapes below are what store/progressStore.ts and store/userStore.ts persisted at 20c923a,
// including the state this version drops. Zustand wrote them as { state, version: 0 }.
const legacyProgress = {
  userProgress: {
    xp: 1730, level: 4, habitsCompleted: 3, deepWorkMinutes: 45,
    lessonsCompleted: ['stoic-001', 'stoic-002', 'eq-001', 'gita-viz-level1'],
    achievements: ['first-lesson'], currentStreak: 6, lastActivityDate: '2026-12-02',
  },
  pathwayProgress: {
    completedLessons: ['stoic-002', 'eq-001', 'eq-002', 'mm-habits-001'],
    currentLesson: null, totalXP: 1500, streakDays: 0, lastActivity: '2026-12-02T09:10:00.000Z',
  },
  achievements: [],
  bookmarks: [{ lessonId: 'eq-001', pathwayId: 'eq-level1', moduleId: 'emotional-intelligence', scrollPosition: 120, timestamp: '2026-11-30T10:00:00.000Z', completed: true }],
  lastViewedLesson: { lessonId: 'stoic-002', pathwayId: 'stoic-level1', moduleId: 'stoicism', scrollPosition: 0, timestamp: '2026-12-02T09:00:00.000Z', completed: true },
  weeklyChallenge: { id: 'weekly-2026-11-29', title: 'Knowledge Seeker', description: 'Complete 7 lessons this week', target: 7, metric: 'lessons', xpReward: 500, current: 4, startDate: '2026-11-29', endDate: '2026-12-05', completed: false, claimed: false },
  challengeCompletions: [{ challengeId: 'c1', response: 'did the thing', completedAt: '2026-11-20T00:00:00.000Z', xpEarned: 50 }],
  starredCards: [
    { cardId: 'stoic-001-content-2', lessonId: 'stoic-001', moduleId: 'stoicism', cardType: 'content', title: 'The Basics', content: 'Some **text**', starredAt: '2026-12-01T08:00:00.000Z' },
    { cardId: 'eq-001-takeaway-9', lessonId: 'eq-001', moduleId: 'emotional-intelligence', cardType: 'takeaway', title: 'Key Takeaway', content: 'Name it to tame it', starredAt: '2026-12-01T09:00:00.000Z' },
  ],
  unlockedBadges: [{ id: 'streak-3', name: 'Spark', unlockedAt: '2026-11-29T00:00:00.000Z' }],
  unlockedVisualizations: ['habit-loop'],
  pendingVizUnlock: { vizId: 'habit-loop', moduleId: 'personal-development', levelId: 'pd-level1' },
  longestStreak: 11, streakFreezes: 1, lastFreezeUsed: null, freezeRefreshDate: '2026-11-29',
  notificationSchedule: { enabled: true, scheduledTime: '09:00' },
  pendingLevelUp: 4,
};

const legacyUser = {
  profile: { name: 'Asha', primaryGoal: '', learningStyle: '', dailyTime: 15, selectedDomains: [], createdAt: '2026-01-05T00:00:00.000Z' },
  isOnboarded: true,
  onboardingProgress: null,
  settings: { theme: 'light', notifications: true, soundEnabled: true, dailyReminder: null },
  notificationPermission: 'granted',
  reviewReminder: null,
  pendingAchievement: { id: 'first-lesson', name: 'First Steps', xpReward: 50 },
  freeModules: ['stoicism', 'emotional-intelligence'],
  purchasedModules: ['astronomy'],
  hasLifetimeAccess: false,
  favoriteModules: ['stoicism', 'bhagavad-gita'],
  trialStartDate: '2026-10-01T00:00:00.000Z',
};

const spacedBlob = JSON.stringify({ state: { unlockedCards: [{ id: 'fc-1', front: 'q', back: 'a' }], reviewHistory: [], lastReviewDate: '2026-11-01', totalReviews: 12 }, version: 0 });
const v0 = (state: unknown) => JSON.stringify({ state, version: 0 });

let failed = 0;
const assert = (ok: boolean, msg: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`);
  if (!ok) failed++;
};
const stable = (v: unknown): string => JSON.stringify(v, (_k, val) =>
  val !== null && typeof val === 'object' && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => a.localeCompare(b))) : val);
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
const sorted = (a: string[]) => [...a].sort();

const server = await createServer({
  root: APP,
  configFile: path.join(APP, 'vite.config.ts'),
  server: { middlewareMode: true, fs: { strict: false } },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { KEYS } = await server.ssrLoadModule('/src/state/keys.ts');
  const m = await server.ssrLoadModule('/src/state/migrate.ts');
  const wire = await server.ssrLoadModule('/src/sync/wire.ts');

  assert(KEYS.progress === 'gyanmarg-progress' && KEYS.prefs === 'gyanmarg-user' && KEYS.spacedRepetition === 'gyanmarg-spaced-repetition-v3', 'storage key names are unchanged');

  disk.set(KEYS.progress, v0(legacyProgress));
  disk.set(KEYS.prefs, v0(legacyUser));
  disk.set(KEYS.spacedRepetition, spacedBlob);
  disk.set('gyanmarg-habits', v0({ habits: [], completions: [] }));

  // Loading the real stores runs zustand's persist with the seeded storage, as a browser would on first open.
  const { useProgress } = await server.ssrLoadModule('/src/state/progress.ts');
  const { usePrefs } = await server.ssrLoadModule('/src/state/prefs.ts');
  await useProgress.persist.rehydrate();
  await usePrefs.persist.rehydrate();
  const p = useProgress.getState();
  const prefs = usePrefs.getState();

  const union = sorted(['stoic-001', 'stoic-002', 'eq-001', 'gita-viz-level1', 'eq-002', 'mm-habits-001']);
  assert(same(sorted(p.completed), union), `completed lessons are the union of both old arrays (${p.completed.length} of 6)`);
  assert(new Set(p.completed).size === p.completed.length, 'no lesson is stored twice');
  assert(p.xp === 1730, `XP is kept (${p.xp})`);
  assert(p.level === 4, `level is kept (${p.level})`);
  assert(p.streak.current === 6 && p.streak.longest === 11 && p.streak.lastActiveDate === '2026-12-02', `streak, longest streak and its date are kept (${JSON.stringify(p.streak)})`);
  assert(same(p.starredCards, legacyProgress.starredCards), 'starred cards are kept');
  assert(same(p.bookmarks, legacyProgress.bookmarks), 'lesson bookmarks are kept');
  assert(p.lastRead?.moduleId === 'stoicism' && p.lastRead?.lessonId === 'stoic-002', 'last viewed lesson becomes the Continue target');
  assert(prefs.name === 'Asha' && same(prefs.favoriteModules, ['stoicism', 'bhagavad-gita']), 'name and favourite modules are kept');
  assert(same(prefs.reader, m.DEFAULT_READER) && prefs.reader.mode === 'reels' && prefs.reader.autoNext === true && prefs.reader.quizzes === false, 'reader prefs start at their defaults');

  const storedProgress = JSON.parse(disk.get(KEYS.progress)!);
  const storedPrefs = JSON.parse(disk.get(KEYS.prefs)!);
  assert(storedProgress.version === 2 && storedPrefs.version === 1, `progress is rewritten at version 2 and prefs at version 1 (${storedProgress.version}, ${storedPrefs.version})`);
  assert(same(storedProgress.state.readingLog, m.EMPTY_PROGRESS.readingLog) && same(storedProgress.state.reviewedAt, {}), 'a pre-version reader starts with an empty reading log');
  assert(same(sorted(storedProgress.state.completed), union) && storedProgress.state.xp === 1730, 'the rewritten progress key holds the migrated data');
  const dead = ['pendingLevelUp', 'pendingVizUnlock', 'unlockedVisualizations', 'weeklyChallenge', 'notificationSchedule', 'userProgress', 'pathwayProgress'];
  assert(dead.every((k) => !(k in storedProgress.state)), 'dead state is gone from the progress key');
  assert(disk.get(KEYS.spacedRepetition) === spacedBlob, 'the flashcard key is byte-identical');
  assert(disk.has('gyanmarg-habits'), 'the habits key is still there');

  await useProgress.persist.rehydrate();
  assert(same(sorted(useProgress.getState().completed), union) && useProgress.getState().xp === 1730, 'a second load of the version 1 key changes nothing');

  disk.set(KEYS.prefs, JSON.stringify({ state: { name: 'Asha', favoriteModules: [], reader: { mode: 'speed', quizzes: true, showXp: true, showStreak: true, celebrations: false, autoNext: true, endless: true, fontScale: 1.2 } }, version: 1 }));
  await usePrefs.persist.rehydrate();
  const v1Reader = usePrefs.getState().reader;
  assert(v1Reader.mode === 'speed' && v1Reader.quizzes && v1Reader.fontScale === 1.2 && v1Reader.wpm === 350 && v1Reader.reviewSeconds === 'auto', `a version 1 key saved before speed and review time existed loads them at their defaults (${v1Reader.wpm}, ${v1Reader.reviewSeconds})`);

  useProgress.getState().completeLesson('stoic-001', 100);
  assert(useProgress.getState().xp === 1730, 'finishing an already completed lesson adds no XP');
  useProgress.getState().completeLesson('stoic-003', 100);
  assert(useProgress.getState().xp === 1830 && useProgress.getState().completed.includes('stoic-003'), 'finishing a new lesson adds it and its XP');

  const purchased = m.toProgressData({ ...legacyProgress, userProgress: { ...legacyProgress.userProgress, xp: 230, level: 11 } });
  assert(purchased.level === 11 && purchased.xp === 230, 'a level above what XP implies (after an XP purchase) is not lowered');
  const cloudWritten = m.toProgressData({ userProgress: legacyProgress.userProgress, pathwayProgress: legacyProgress.pathwayProgress, longestStreak: 2 });
  assert(cloudWritten.completed.length === 6 && cloudWritten.streak.longest === 6 && cloudWritten.starredCards.length === 0, 'the shape the old cloud hydrate wrote (no starred cards) migrates');
  for (const junk of [undefined, null, 7, 'x', [], {}, { userProgress: null, starredCards: 'no' }]) {
    const out = m.toProgressData(junk);
    if (!same(out, m.EMPTY_PROGRESS)) assert(false, `junk input ${JSON.stringify(junk)} yields empty progress`);
  }
  assert(same(m.toPrefsData(undefined), m.EMPTY_PREFS), 'missing or junk storage yields empty state, not a crash');
  assert((prefs as { shareName?: unknown }).shareName === true, 'prefs from before the share name switch read it as on');
  assert((m.toPrefsData({ name: 'Asha', shareName: false }) as { shareName?: unknown }).shareName === false && (m.toPrefsData({ shareName: 'no' }) as { shareName?: unknown }).shareName === true, 'a stored share name switch is kept, junk reads as on');
  assert((m.mergePrefs({ ...m.EMPTY_PREFS, shareName: false } as typeof m.EMPTY_PREFS, m.EMPTY_PREFS) as { shareName?: unknown }).shareName === false, "sync keeps this device's share name switch");
  assert(m.DEFAULT_READER.fontScale === 1 && m.DEFAULT_READER.endless === true && m.DEFAULT_READER.showXp && m.DEFAULT_READER.showStreak && !m.DEFAULT_READER.celebrations, 'reader defaults are the owner\'s picks');
  const d = m.DEFAULT_READER;
  assert(d.palette === 'sepia' && d.lightPalette === 'sepia' && d.nightAfterSunset === false && d.font === 'lexend' && d.lineHeight === 1.75 && d.letterSpacing === 0.01 && d.measure === 'medium' && d.ruler === 'line' && d.underlineKeyTerms === true && d.reduceMotion === 'system', 'reading defaults are the owner\'s picks: Sepia, Lexend 19px, line 1.75, +0.01em, 66ch, ruler line, key terms underlined');
  const fromTheme = (theme: string) => m.toPrefsData({ reader: { mode: 'article', theme, fontScale: 1.2 } }).reader;
  assert(fromTheme('dark').palette === 'night' && fromTheme('dark').lightPalette === 'sepia', 'a stored dark theme reads as Night, with Sepia to switch back to');
  assert(fromTheme('light').palette === 'cyanotype' && fromTheme('light').lightPalette === 'cyanotype', 'a stored light theme reads as the cyanotype, for both palette and light palette');
  assert(fromTheme('auto').palette === 'sepia' && fromTheme('auto').lightPalette === 'sepia', 'a stored auto theme reads as Sepia');
  assert(!('theme' in fromTheme('dark')) && fromTheme('dark').mode === 'article' && fromTheme('dark').fontScale === 1.2, 'the theme field is dropped and the rest of the reader is kept');
  assert(m.toPrefsData({ reader: { palette: 'hc-dark', theme: 'light' } }).reader.palette === 'hc-dark', 'a stored palette wins over a leftover theme');
  const bare = m.toPrefsData({ reader: { mode: 'twice', wpm: 400, fontScale: 1.15 } }).reader;
  assert(bare.font === 'lexend' && bare.lineHeight === 1.75 && bare.letterSpacing === 0.01 && bare.measure === 'medium' && bare.ruler === 'line' && bare.underlineKeyTerms && bare.reduceMotion === 'system' && bare.nightAfterSunset === false, 'prefs stored before the reading settings existed read them at their defaults');
  const wildType = m.toPrefsData({ reader: { palette: 'folio-dark', font: 'comic', lineHeight: 9, letterSpacing: -1, measure: 'huge', ruler: 1, reduceMotion: 'yes', lightPalette: 'night' } }).reader;
  assert(wildType.palette === 'sepia' && wildType.font === 'lexend' && wildType.lineHeight === 2.1 && wildType.letterSpacing === 0 && wildType.measure === 'medium' && wildType.ruler === 'line' && wildType.reduceMotion === 'system' && wildType.lightPalette === 'sepia', 'unknown palettes and fonts fall back, spacing is clamped, a dark light-palette is refused');
  assert(m.toPrefsData({ reader: { palette: 'night', lightPalette: 'hc-light' } }).reader.lightPalette === 'hc-light' && m.toPrefsData({ reader: { palette: 'cyanotype', lightPalette: 'sepia' } }).reader.lightPalette === 'cyanotype', 'the light palette is kept under Night and follows a light palette');

  disk.set(KEYS.prefs, JSON.stringify({ state: { name: 'Asha', favoriteModules: [], reader: { mode: 'reels', theme: 'dark', quizzes: false, showXp: true, showStreak: true, celebrations: false, autoNext: true, endless: true, fontScale: 1.05, wpm: 350, reviewSeconds: 'auto' } }, version: 1 }));
  await usePrefs.persist.rehydrate();
  const current = usePrefs.getState().reader;
  assert(current.palette === 'night' && current.font === 'lexend' && current.ruler === 'line' && current.fontScale === 1.05 && !('theme' in current), `a version 1 key from before palettes loads as Night with the new fields at their defaults (${current.palette}, ${current.font})`);
  usePrefs.getState().setReader({ palette: 'hc-light' });
  usePrefs.getState().setReader({ palette: 'night' });
  assert(usePrefs.getState().reader.lightPalette === 'hc-light', 'choosing a light palette remembers it for the header switch');
  const written = JSON.parse(disk.get(KEYS.prefs)!).state.reader;
  assert(written.palette === 'night' && !('theme' in written), 'the rewritten prefs key holds the palette and no theme');
  usePrefs.getState().setReader({ ...usePrefs.getState().reader, theme: 'auto' });
  assert(usePrefs.getState().reader.palette === 'sepia' && !('theme' in usePrefs.getState().reader), 'the compat theme setter, given the whole reader, still sets the palette');

  const presets = await server.ssrLoadModule('/src/state/presets.ts');
  assert(presets.matchPreset(m.DEFAULT_READER)?.id === 'default', 'the defaults match the Polymind default preset');
  for (const p of presets.PRESETS) {
    const applied = m.toPrefsData({ reader: { ...m.DEFAULT_READER, ...p.fields(m.DEFAULT_READER) } }).reader;
    assert(presets.matchPreset(applied)?.id === p.id, `applying ${p.label} then matching finds it`);
  }
  const nightLow = m.toPrefsData({ reader: { ...m.DEFAULT_READER, palette: 'night' } }).reader;
  assert(presets.PRESETS.find((p: { id: string }) => p.id === 'low-vision').fields(nightLow).palette === 'hc-dark', 'Low vision keeps a dark reader dark');
  assert(presets.matchPreset({ ...m.DEFAULT_READER, fontScale: 1.25 }) === null, 'anything else is Custom');

  const chosen = m.toPrefsData({ reader: { mode: 'pages', endless: false, fontScale: 1.2 } }).reader;
  assert(chosen.mode === 'pages' && chosen.endless === false && chosen.fontScale === 1.2 && chosen.autoNext === true, 'a stored reading mode not built yet is kept, and missing fields take defaults');
  assert(m.toPrefsData({ reader: { mode: 'chat', fontScale: 9 } }).reader.mode === 'reels' && m.toPrefsData({ reader: { fontScale: 9 } }).reader.fontScale === 1.4, 'an unknown mode reads as reels and text size is clamped');
  assert(m.DEFAULT_READER.wpm === 350 && m.DEFAULT_READER.reviewSeconds === 'auto' && chosen.wpm === 350 && chosen.reviewSeconds === 'auto', 'prefs stored before speed and review time existed read as 350 words a minute and auto review');
  const paced = m.toPrefsData({ reader: { mode: 'twice', wpm: 425, reviewSeconds: 6 } }).reader;
  assert(paced.mode === 'twice' && paced.wpm === 425 && paced.reviewSeconds === 6, 'Read twice, its speed and its review time are kept');
  const wild = m.toPrefsData({ reader: { wpm: 5000, reviewSeconds: 0.5 } }).reader;
  const junk = m.toPrefsData({ reader: { wpm: 'fast', reviewSeconds: 'later' } }).reader;
  assert(wild.wpm === 600 && wild.reviewSeconds === 2 && junk.wpm === 350 && junk.reviewSeconds === 'auto', `speed and review time are clamped, junk falls back (${wild.wpm}, ${wild.reviewSeconds}, ${junk.wpm}, ${junk.reviewSeconds})`);
  assert(m.EMPTY_PREFS.libraryView === 'auto' && m.toPrefsData(legacyUser).libraryView === 'auto' && m.toPrefsData({ reader: {} }).libraryView === 'auto', 'prefs stored before the Library view existed read as auto');
  assert(m.toPrefsData({ libraryView: 'stack' }).libraryView === 'stack' && m.toPrefsData({ libraryView: 'shelf' }).libraryView === 'auto' && m.toPrefsData({ libraryView: 3 }).libraryView === 'auto', 'a stored Library view is kept, an unknown one reads as auto');
  assert(m.mergePrefs({ ...m.EMPTY_PREFS, libraryView: 'grid' }, { ...m.EMPTY_PREFS, libraryView: 'stack' }).libraryView === 'grid', "a sync keeps this device's Library view");

  const migrated = m.toProgressData(legacyProgress);
  const cloudDoc = { uid: 'u1', user: legacyUser, progress: legacyProgress, habits: { habits: [], completions: [] }, spacedRepetition: JSON.parse(spacedBlob).state };

  const fresh = wire.planSync({ progress: m.EMPTY_PROGRESS, prefs: m.EMPTY_PREFS, spacedRepetition: null }, cloudDoc);
  assert(same(sorted(fresh.local.progress.completed), union) && fresh.local.progress.xp === 1730 && fresh.local.progress.streak.current === 6, 'an empty device pulls the full cloud copy');
  const pushedBack = m.toProgressData(fresh.push?.progress ?? cloudDoc.progress);
  assert(same(sorted(pushedBack.completed), union) && pushedBack.xp === 1730, 'an empty device cannot shrink the cloud copy');
  assert(fresh.local.prefs.name === 'Asha' && fresh.local.spacedRepetition !== null, 'an empty device also receives the name and the flashcard data');

  const ahead = { ...migrated, completed: [...migrated.completed, 'astro-001'], xp: 2000, streak: { current: 1, longest: 11, lastActiveDate: '2026-12-03' } };
  const plan = wire.planSync({ progress: ahead, prefs: m.toPrefsData(legacyUser), spacedRepetition: null }, cloudDoc);
  const cloudAfter = plan.push!.progress as { userProgress: { lessonsCompleted: string[]; xp: number; currentStreak: number; achievements: string[] }; pathwayProgress: { completedLessons: string[] }; weeklyChallenge: unknown };
  assert(cloudAfter.userProgress.lessonsCompleted.length === 7 && cloudAfter.pathwayProgress.completedLessons.length === 7, 'a device that is ahead pushes the union in the shape old app versions read');
  assert(cloudAfter.userProgress.xp === 2000 && cloudAfter.userProgress.currentStreak === 1, 'XP is the higher value and the streak follows the later date');
  assert(same(cloudAfter.userProgress.achievements, ['first-lesson']) && cloudAfter.weeklyChallenge !== null, 'cloud fields this version no longer tracks are left in place');
  assert((plan.push!.user as { purchasedModules: string[] }).purchasedModules[0] === 'astronomy', 'cloud user fields this version no longer tracks are left in place');

  const settled = wire.planSync(plan.local, { ...cloudDoc, ...plan.push });
  assert(settled.push === null, 'a second sync with nothing new sends nothing');

  const firstEver = wire.planSync({ progress: migrated, prefs: m.toPrefsData(legacyUser), spacedRepetition: JSON.parse(spacedBlob).state }, null);
  assert(m.toProgressData(firstEver.push!.progress).completed.length === 6 && (firstEver.push!.spacedRepetition as { totalReviews: number }).totalReviews === 12, 'a first sign-in uploads this device as the cloud copy');

  const log = await server.ssrLoadModule('/src/state/readingLog.ts');
  const visit = (lessonId: string, startedAt: string, extra: Record<string, unknown> = {}) => ({
    lessonId, moduleId: 'stoicism', startedAt, endedAt: startedAt, activeSeconds: 240, cardsSeen: 10, totalCards: 10, mode: 'reels', completed: true, wordsRead: 900, ...extra,
  });
  const v1Key = { state: { ...m.toProgressData(legacyProgress), readingLog: undefined, reviewedAt: undefined }, version: 1 };
  disk.set(KEYS.progress, JSON.stringify(v1Key));
  await useProgress.persist.rehydrate();
  const fromV1 = useProgress.getState();
  assert(same(sorted(fromV1.completed), union) && fromV1.xp === 1730 && fromV1.starredCards.length === 2, 'a version 1 key saved before the reading log keeps every lesson, XP and saved card');
  assert(fromV1.readingLog.sessions.length === 0 && fromV1.readingLog.rollups.length === 0 && same(fromV1.reviewedAt, {}), 'a version 1 key loads with an empty reading log');
  assert(JSON.parse(disk.get(KEYS.progress)!).version === 2, 'the version 1 key is rewritten at version 2');

  useProgress.getState().logSession(visit('stoic-001', '2026-12-03T08:00:00.000Z', { completed: false, cardsSeen: 4, activeSeconds: 60 }));
  useProgress.getState().logSession(visit('stoic-001', '2026-12-03T08:00:00.000Z', { endedAt: '2026-12-03T08:05:00.000Z' }));
  useProgress.getState().logSession(visit('stoic-002', '2026-12-03T09:00:00.000Z'));
  useProgress.getState().markReviewed('stoic-001');
  const logged = useProgress.getState();
  assert(logged.readingLog.sessions.length === 2 && logged.readingLog.sessions[0].completed && logged.readingLog.sessions[0].activeSeconds === 240, 'writing the same visit on finishing and again on leaving keeps one entry, the later one');
  const savedKey = JSON.parse(disk.get(KEYS.progress)!);
  assert(savedKey.state.readingLog.sessions.length === 2 && typeof savedKey.state.reviewedAt['stoic-001'] === 'string', 'the log and review dates are written to the progress key');

  const imported = m.mergeProgress(m.EMPTY_PROGRESS, m.toProgressData(savedKey.state));
  assert(same(imported.readingLog, logged.readingLog) && same(imported.reviewedAt, logged.reviewedAt), 'an exported backup imports with its reading log and review dates');
  const reimported = m.mergeProgress(imported, m.toProgressData(savedKey.state));
  assert(same(reimported.readingLog, imported.readingLog), 'importing the same backup twice adds nothing');

  const many = Array.from({ length: log.LOG_LIMIT + 5 }, (_, i) => visit(`stoic-${i}`, new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString()));
  const full = many.reduce((acc: unknown, s: unknown) => log.recordSession(acc, s), log.EMPTY_LOG);
  const tallied = log.allTallies(full);
  const sum = (k: string) => tallied.reduce((n: number, t: Record<string, number>) => n + t[k], 0);
  assert(full.sessions.length === log.LOG_LIMIT && full.rolledBefore === many[5].startedAt, `the log keeps the newest ${log.LOG_LIMIT} visits (${full.sessions.length})`);
  assert(sum('sessions') === many.length && sum('activeSeconds') === many.length * 240 && sum('wordsRead') === many.length * 900, 'visits past the cap are rolled into tallies, so totals stay exact');
  assert(same(log.mergeLogs(full, full), full), 'merging a capped log with itself changes nothing');
  const olderDevice = many.slice(0, 10).reduce((acc: unknown, s: unknown) => log.recordSession(acc, s), log.EMPTY_LOG);
  const both = log.mergeLogs(olderDevice, full);
  assert(log.allTallies(both).reduce((n: number, t: { sessions: number }) => n + t.sessions, 0) === many.length, 'a device holding visits the other already rolled up does not double count them');
  assert(log.parseLog({ sessions: [{ lessonId: 'x' }, 7, visit('a', 'nope')], rollups: 'no' }).sessions.length === 0, 'junk log entries are dropped');

  const cloudWithLog = { ...cloudDoc, progress: wire.toCloudProgress(logged, cloudDoc.progress) };
  const pulled = wire.planSync({ progress: m.EMPTY_PROGRESS, prefs: m.EMPTY_PREFS, spacedRepetition: null }, cloudWithLog);
  assert(same(pulled.local.progress.readingLog, logged.readingLog) && same(pulled.local.progress.reviewedAt, logged.reviewedAt), 'an empty device pulls the reading log and review dates from the cloud');
  const otherDevice = { ...m.EMPTY_PROGRESS, readingLog: log.recordSession(log.EMPTY_LOG, visit('stoic-009', '2026-12-04T07:00:00.000Z')) };
  const synced = wire.planSync({ progress: otherDevice, prefs: m.EMPTY_PREFS, spacedRepetition: null }, cloudWithLog);
  const pushedLog = m.toProgressData(synced.push!.progress).readingLog;
  assert(pushedLog.sessions.length === 3 && synced.local.progress.readingLog.sessions.length === 3, 'sync unions the log by visit, so neither device loses one');
  assert(wire.planSync(synced.local, { ...cloudWithLog, ...synced.push }).push === null, 'a second sync of the log sends nothing');
  const legacyCloud = wire.planSync({ progress: logged, prefs: m.EMPTY_PREFS, spacedRepetition: null }, cloudDoc);
  assert(m.toProgressData(legacyCloud.push!.progress).readingLog.sessions.length === 2, 'a cloud copy written before the log gains this device\'s log');

  assert(m.liveStreak({ current: 6, longest: 6, lastActiveDate: '2026-12-02' }, new Date('2026-12-03T10:00:00Z')) === 6 && m.liveStreak({ current: 6, longest: 6, lastActiveDate: '2026-11-30' }, new Date('2026-12-03T10:00:00Z')) === 0, 'a streak not kept up since the day before yesterday shows as 0');
  const next = m.streakAfterReading({ current: 6, longest: 6, lastActiveDate: '2026-12-02' }, new Date('2026-12-03T10:00:00Z'));
  assert(next.current === 7 && next.longest === 7, 'reading the day after extends the streak');
} finally {
  await server.close();
}

console.log(failed ? `${failed} FAILED` : 'all migration checks passed');
process.exit(failed ? 1 : 0);
