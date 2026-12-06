import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Brain, CheckCircle2, RotateCw } from 'lucide-react-native';
import type { ReviewRating } from '@polymind/core';
import {
  EditorialHeader,
  GoldPill,
  PrimaryButton,
  ScreenScroll,
  SurfaceCard,
  usePolymindColors,
} from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography } from '@/constants/Theme';
import { useProgressStore, useSpacedRepetitionStore } from '@/services/sync';

const RATINGS: { rating: ReviewRating; label: string }[] = [
  { rating: 1, label: 'Again' },
  { rating: 3, label: 'Good' },
  { rating: 5, label: 'Easy' },
];

export default function ReviewScreen() {
  const colors = usePolymindColors();
  const dueCards = useSpacedRepetitionStore((s) => s.getDueCards());
  const unlockedCount = useSpacedRepetitionStore((s) => s.unlockedCards.length);
  const masteredCount = useSpacedRepetitionStore((s) => s.getMasteredCount());
  const totalReviews = useSpacedRepetitionStore((s) => s.totalReviews);
  const reviewCard = useSpacedRepetitionStore((s) => s.reviewCard);
  const incrementReviewCount = useProgressStore((s) => s.incrementReviewCount);

  const [showBack, setShowBack] = useState(false);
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
      <EditorialHeader
        eyebrow="SM-2 Active Recall"
        title="Spaced Repetition"
        subtitle="Review due cards at optimal memory intervals."
      />

      <View style={styles.statsRow}>
        <SurfaceCard style={styles.statCard}>
          <Text style={[styles.statVal, { color: colors.accentBright }]}>{dueCards.length}</Text>
          <Text style={[styles.statLbl, { color: colors.textMuted }]}>Due Today</Text>
        </SurfaceCard>
        <SurfaceCard style={styles.statCard}>
          <Text style={[styles.statVal, { color: colors.sage }]}>{masteredCount}</Text>
          <Text style={[styles.statLbl, { color: colors.textMuted }]}>Mastered</Text>
        </SurfaceCard>
        <SurfaceCard style={styles.statCard}>
          <Text style={[styles.statVal, { color: colors.text }]}>{totalReviews}</Text>
          <Text style={[styles.statLbl, { color: colors.textMuted }]}>Reviewed</Text>
        </SurfaceCard>
      </View>

      {currentCard ? (
        <SurfaceCard accentBorder style={styles.flashcard}>
          <View style={styles.cardTop}>
            <GoldPill label={currentCard.category ?? 'Flashcard'} />
            <Pressable onPress={() => setShowBack((v) => !v)} style={styles.flipBtn}>
              <RotateCw color={colors.textMuted} size={16} />
              <Text style={[styles.flipText, { color: colors.textMuted }]}>
                {showBack ? 'Show Prompt' : 'Reveal Answer'}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.cardText, { color: colors.text }]}>
            {showBack ? currentCard.back : currentCard.front}
          </Text>

          {showBack ? (
            <View style={styles.ratingRow}>
              {RATINGS.map((item) => (
                <View key={item.rating} style={{ flex: 1 }}>
                  <PrimaryButton
                    label={item.label}
                    variant={item.rating === 1 ? 'outline' : 'gold'}
                    onPress={() => handleRate(item.rating)}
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
              <Brain color={colors.accent} size={32} />
            ) : (
              <CheckCircle2 color={colors.sage} size={32} />
            )}
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {unlockedCount === 0 ? 'No Cards Unlocked Yet' : 'All Caught Up'}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              {unlockedCount === 0
                ? 'Complete lessons in Explore to unlock spaced repetition flashcards.'
                : 'You have reviewed every due card for today.'}
            </Text>
          </View>
        </SurfaceCard>
      )}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    gap: PolymindTheme.spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
  },
  statVal: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size['2xl'],
    fontWeight: '700',
  },
  statLbl: {
    fontSize: PolymindTypography.size.xs,
  },
  flashcard: {
    minHeight: 240,
    justifyContent: 'space-between',
    gap: PolymindTheme.spacing.lg,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flipText: {
    fontSize: PolymindTypography.size.xs,
    fontWeight: '600',
  },
  cardText: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.xl,
    lineHeight: 28,
  },
  ratingRow: {
    flexDirection: 'row',
    gap: PolymindTheme.spacing.sm,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: PolymindTheme.spacing.lg,
    gap: PolymindTheme.spacing.sm,
  },
  emptyTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.xl,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: PolymindTypography.size.sm,
    textAlign: 'center',
    lineHeight: 20,
  },
});
