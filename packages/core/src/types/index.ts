// Shared platform-agnostic domain types for Polymind (Web + Mobile)

export type LessonType = 'intro' | 'concept' | 'exercise' | 'quiz' | 'reflection' | 'challenge';

export interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface LessonContent {
  overview: string;
  mainContent: string;
  keyTakeaway: string;
  actionItem?: string;
  quiz?: QuizQuestion;
}

export interface PathwayLesson {
  id: string;
  title: string;
  type: LessonType;
  duration: number;
  xpReward: number;
  content: LessonContent;
}

export interface PathwayLevel {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  lessons: PathwayLesson[];
  unlockRequirement: number;
}

export interface UserProfile {
  name: string;
  primaryGoal: string;
  learningStyle: string;
  dailyTime: number;
  selectedDomains: string[];
  createdAt: string;
  updatedAt?: string;
}

export type FolioPaletteId = 'sepia' | 'cyanotype' | 'night' | 'hc-dark' | 'hc-light';

export interface UserSettings {
  theme: 'dark' | 'light';
  palette?: FolioPaletteId;
  notifications: boolean;
  soundEnabled: boolean;
  dailyReminder: string | null;
}

export interface OnboardingData {
  name: string;
  primaryGoal?: string;
  learningStyle?: string;
  dailyTime?: number;
  selectedDomains?: string[];
  freeModules?: string[];
}

export interface OnboardingProgress {
  step: number;
  data: Partial<OnboardingData>;
  updatedAt: string;
}

export interface UserProgress {
  xp: number;
  level: number;
  habitsCompleted: number;
  deepWorkMinutes: number;
  lessonsCompleted: string[];
  achievements: string[];
  currentStreak: number;
  lastActivityDate: string;
}

export interface PathwayProgress {
  completedLessons: string[];
  currentLesson: string | null;
  totalXP: number;
  streakDays: number;
  lastActivity: string;
}

export interface Achievement {
  id: string;
  unlockedAt: string;
}

export interface LessonBookmark {
  lessonId: string;
  pathwayId: string;
  moduleId: string;
  scrollPosition: number;
  timestamp: string;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  metric: 'lessons' | 'xp' | 'deepWork' | 'reviews';
  xpReward: number;
  startDate: string;
  endDate: string;
  completed: boolean;
  claimed: boolean;
}

export interface ChallengeCompletion {
  challengeId: string;
  response: string;
  xpEarned: number;
  completedAt: string;
}

export interface StarredCard {
  cardId: string;
  lessonId: string;
  moduleId: string;
  cardType: 'overview' | 'content' | 'quiz' | 'takeaway' | 'action' | 'visualization';
  title: string;
  content: string;
  starredAt: string;
}

export type ReviewRating = 1 | 2 | 3 | 4 | 5;

export interface SpacedRepetitionCard {
  id: string;
  front: string;
  back: string;
  category?: string;
  pathwayId?: string;
  lessonId?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
}

export interface FlashcardWithScheduling extends SpacedRepetitionCard {
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewDate: string;
  lapses: number;
  lastReviewedAt?: string;
}

export interface ReviewHistoryEntry {
  cardId: string;
  rating: ReviewRating;
  reviewedAt: string;
}

export type GameType = 'matching' | 'recall' | 'sequence' | 'speed';

export interface GameScore {
  lessonId: string;
  gameType: GameType;
  score: number;
  xpEarned: number;
  playedAt: string;
}

export const HINT_COST = 15;
export const MAX_HINTS_PER_SESSION = 3;

export interface SyncStorePayload {
  user: {
    profile: UserProfile | null;
    isOnboarded: boolean;
    settings: UserSettings;
    favoriteModules?: string[];
  };
  progress: {
    userProgress: UserProgress;
    pathwayProgress: PathwayProgress;
    achievements: Achievement[];
    bookmarks: LessonBookmark[];
    lastViewedLesson: LessonBookmark | null;
    weeklyChallenge: WeeklyChallenge | null;
    challengeCompletions: ChallengeCompletion[];
    starredCards?: StarredCard[];
    longestStreak: number;
    streakFreezes: number;
    lastFreezeUsed: string | null;
    freezeRefreshDate: string;
  };
  habits: {
    habits: unknown[];
    completions: unknown[];
  };
  spacedRepetition: {
    unlockedCards: FlashcardWithScheduling[];
    reviewHistory: ReviewHistoryEntry[];
    lastReviewDate: string | null;
    totalReviews: number;
  };
}

export interface SyncUserDocument extends SyncStorePayload {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  createdAt: string;
  lastSyncAt: string;
}
