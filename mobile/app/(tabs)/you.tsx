import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Brain, CheckCircle2, Flame, RotateCw, Trophy } from 'lucide-react-native';
import { XP_PER_LEVEL, type ReviewRating } from '@polymind/core';
import {
  EditorialHeader,
  GoldPill,
  PrimaryButton,
  ProgressBar,
  ScreenScroll,
  SurfaceCard,
  usePolymindColors,
} from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography } from '@/constants/Theme';
import { useGameStore, useProgressStore, useSpacedRepetitionStore } from '@/services/sync';

type YouTab = 'reading' | 'remember' | 'path' | 'badges';

const TABS: { id: YouTab; label: string }[] = [
  { id: 'reading', label: 'Reading' },
  { id: 'remember', label: 'Things to remember' },
  { id: 'path', label: 'Your path' },
  { id: 'badges', label: 'Badges' },
];

const RATINGS: { rating: ReviewRating; label: string }[] = [
  { rating: 1, label: 'Again' },
  { rating: 3, label: 'Good' },
  { rating: 5, label: 'Easy' },
];

export default function YouScreen() {
  const colors = usePolymindColors();
  const [activeTab, setActiveTab] = useState<YouTab>('reading');
  const [showBack, setShowBack] = useState(false);

  const userProgress = useProgressStore((s) => s.userProgress);
  const longestStreak = useProgressStore((s) => s.longestStreak);
  const streakFreezes = useProgressStore((s) => s.streakFreezes);
  const weeklyChallenge = useProgressStore((s) => s.weeklyChallenge);
  const achievements = useProgressStore((s) => s.achievements);
  const generateWeeklyChallenge = useProgressStore((s) => s.generateWeeklyChallenge);
  const claimWeeklyReward = useProgressStore((s) => s.claimWeeklyReward);
  const incrementReviewCount = useProgressStore((s) => s.incrementReviewCount);

  const unlockedCards = useSpacedRepetitionStore((s) => s.unlockedCards);
  const totalReviews = useSpacedRepetitionStore((s) => s.totalReviews);
  const reviewCard = useSpacedRepetitionStore((s) => s.reviewCard);

  const { dueCards, unlockedCount, masteredCount } = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const due = unlockedCards.filter((c) => c.nextReviewDate <= today);
    const mastered = unlockedCards.filter((c) => c.repetitions >= 3 && c.interval >= 21).length;
    return { dueCards: due, unlockedCount: unlockedCards.length, masteredCount: mastered };
  }, [unlockedCards]);

  const totalGamesPlayed = useGameStore((s) => s.totalGamesPlayed);
  const totalGameXP = useGameStore((s) => s.totalGameXP);

  const currentLevelXP = userProgress.xp % XP_PER_LEVEL;
  const levelProgress = (currentLevelXP / XP_PER_LEVEL) * 100;
  const currentCard = dueCards[0];

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    reviewCard(currentCard.id, rating);
    incrementReviewCount();
    setShowBack(false);
  };

  return (
    <ScreenScroll>
      <EditorialHeader eyebrow="Ledger" title="Your reading" />

      {/* Horizontal Folio Tab Row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabBar, { borderBottomColor: colors.rule }]}
        contentContainerStyle={styles.tabRow}
      >
        {TABS.map((t) => {
          const active = t.id === activeTab;
          return (
            <Pressable
              key={t.id}
              onPress={() => setActiveTab(t.id)}
              style={[
                styles.tabBtn,
                { borderBottomColor: active ? colors.accent : 'transparent' },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? colors.text : colors.text2 },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {activeTab === 'reading' ? (
        <View style={styles.sectionGap}>
          <SurfaceCard accentBorder>
            <View style={styles.rowBetween}>
              <GoldPill label={`Level ${userProgress.level}`} />
              <Text style={[styles.mono, { color: colors.accent }]}>
                {userProgress.xp.toLocaleString()} XP
              </Text>
            </View>
            <ProgressBar progress={levelProgress} />
            <Text style={[styles.caption, { color: colors.text2 }]}>
              {XP_PER_LEVEL - currentLevelXP} XP to Level {userProgress.level + 1}
            </Text>
          </SurfaceCard>

          <View style={styles.statsRow}>
            <SurfaceCard style={styles.statCard}>
              <Flame color={colors.accent} size={18} />
              <Text style={[styles.statVal, { color: colors.heading }]}>
                {userProgress.currentStreak}d
              </Text>
              <Text style={[styles.caption, { color: colors.text2 }]}>
                Streak ({streakFreezes} freeze)
              </Text>
            </SurfaceCard>

            <SurfaceCard style={styles.statCard}>
              <Text style={[styles.statVal, { color: colors.heading }]}>
                {userProgress.lessonsCompleted.length}
              </Text>
              <Text style={[styles.caption, { color: colors.text2 }]}>Lessons Read</Text>
            </SurfaceCard>

            <SurfaceCard style={styles.statCard}>
              <Text style={[styles.statVal, { color: colors.heading }]}>{longestStreak}d</Text>
              <Text style={[styles.caption, { color: colors.text2 }]}>Best Streak</Text>
            </SurfaceCard>
          </View>
        </View>
      ) : null}

      {activeTab === 'remember' ? (
        <View style={styles.sectionGap}>
          <View style={styles.statsRow}>
            <SurfaceCard style={styles.statCard}>
              <Text style={[styles.statVal, { color: colors.accent }]}>{dueCards.length}</Text>
              <Text style={[styles.caption, { color: colors.text2 }]}>Due Today</Text>
            </SurfaceCard>
            <SurfaceCard style={styles.statCard}>
              <Text style={[styles.statVal, { color: colors.heading }]}>{masteredCount}</Text>
              <Text style={[styles.caption, { color: colors.text2 }]}>Mastered</Text>
            </SurfaceCard>
            <SurfaceCard style={styles.statCard}>
              <Text style={[styles.statVal, { color: colors.heading }]}>{totalReviews}</Text>
              <Text style={[styles.caption, { color: colors.text2 }]}>Reviewed</Text>
            </SurfaceCard>
          </View>

          {currentCard ? (
            <SurfaceCard accentBorder style={styles.flashcard}>
              <View style={styles.rowBetween}>
                <GoldPill label={currentCard.category ?? 'Flashcard'} />
                <Pressable onPress={() => setShowBack((v) => !v)} style={styles.rowGap}>
                  <RotateCw color={colors.text2} size={15} />
                  <Text style={[styles.caption, { color: colors.text2 }]}>
                    {showBack ? 'Prompt' : 'Answer'}
                  </Text>
                </Pressable>
              </View>
              <Text style={[styles.cardPrompt, { color: colors.text }]}>
                {showBack ? currentCard.back : currentCard.front}
              </Text>
              {showBack ? (
                <View style={styles.statsRow}>
                  {RATINGS.map((r) => (
                    <View key={r.rating} style={{ flex: 1 }}>
                      <PrimaryButton
                        label={r.label}
                        variant={r.rating === 1 ? 'outline' : 'gold'}
                        onPress={() => handleRate(r.rating)}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <PrimaryButton label="Show Answer" onPress={() => setShowBack(true)} />
              )}
            </SurfaceCard>
          ) : (
            <SurfaceCard>
              <View style={styles.emptyWrap}>
                {unlockedCount === 0 ? (
                  <Brain color={colors.accent} size={28} />
                ) : (
                  <CheckCircle2 color={colors.accent} size={28} />
                )}
                <Text style={[styles.cardTitle, { color: colors.heading }]}>
                  {unlockedCount === 0 ? 'No Cards Unlocked Yet' : 'All Caught Up'}
                </Text>
                <Text style={[styles.bodyMuted, { color: colors.text2 }]}>
                  {unlockedCount === 0
                    ? 'Finish lessons in the Library to unlock spaced repetition cards.'
                    : 'You have reviewed every due card for today.'}
                </Text>
              </View>
            </SurfaceCard>
          )}
        </View>
      ) : null}

      {activeTab === 'path' ? (
        <SurfaceCard accentBorder>
          <View style={styles.rowBetween}>
            <View style={styles.rowGap}>
              <Trophy color={colors.accent} size={18} />
              <Text style={[styles.cardTitle, { color: colors.heading }]}>
                {weeklyChallenge ? weeklyChallenge.title : 'Weekly Challenge'}
              </Text>
            </View>
            {weeklyChallenge ? <GoldPill label={`+${weeklyChallenge.xpReward} XP`} /> : null}
          </View>
          {weeklyChallenge ? (
            <>
              <Text style={[styles.bodyMuted, { color: colors.text2 }]}>
                {weeklyChallenge.description} ({weeklyChallenge.current}/{weeklyChallenge.target})
              </Text>
              <ProgressBar
                progress={(weeklyChallenge.current / Math.max(1, weeklyChallenge.target)) * 100}
              />
              {weeklyChallenge.completed && !weeklyChallenge.claimed ? (
                <PrimaryButton label="Claim Reward" onPress={() => claimWeeklyReward()} />
              ) : null}
            </>
          ) : (
            <>
              <Text style={[styles.bodyMuted, { color: colors.text2 }]}>
                Start a 7-day reading goal to earn bonus XP.
              </Text>
              <PrimaryButton label="Start Weekly Challenge" onPress={() => generateWeeklyChallenge()} />
            </>
          )}
        </SurfaceCard>
      ) : null}

      {activeTab === 'badges' ? (
        <SurfaceCard>
          <Text style={[styles.cardTitle, { color: colors.heading }]}>Badges & Games</Text>
          <Text style={[styles.bodyMuted, { color: colors.text2 }]}>
            {achievements.length} badges earned · {totalGamesPlayed} mini-games played ({totalGameXP} XP)
          </Text>
        </SurfaceCard>
      ) : null}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    borderBottomWidth: 1,
    marginBottom: 4,
  },
  tabRow: {
    gap: 16,
  },
  tabBtn: {
    paddingVertical: 10,
    borderBottomWidth: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectionGap: {
    gap: PolymindTheme.spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mono: {
    fontFamily: PolymindTypography.fontFamily.mono,
    fontSize: PolymindTypography.size.base,
    fontWeight: '700',
  },
  caption: {
    fontSize: PolymindTypography.size.xs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: PolymindTheme.spacing.sm,
  },
  statCard: {
    flex: 1,
    padding: 12,
  },
  statVal: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.xl,
    fontWeight: '700',
  },
  flashcard: {
    minHeight: 220,
    justifyContent: 'space-between',
    gap: 16,
  },
  cardPrompt: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.xl,
    lineHeight: 28,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  cardTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.lg,
    fontWeight: '600',
  },
  bodyMuted: {
    fontSize: PolymindTypography.size.sm,
    lineHeight: 20,
    textAlign: 'center',
  },
});
