import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Flame, Gamepad2, Trophy } from 'lucide-react-native';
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
import { useGameStore, useProgressStore } from '@/services/sync';

export default function ChallengesScreen() {
  const colors = usePolymindColors();
  const weeklyChallenge = useProgressStore((s) => s.weeklyChallenge);
  const generateWeeklyChallenge = useProgressStore((s) => s.generateWeeklyChallenge);
  const claimWeeklyReward = useProgressStore((s) => s.claimWeeklyReward);
  const longestStreak = useProgressStore((s) => s.longestStreak);
  const totalGamesPlayed = useGameStore((s) => s.totalGamesPlayed);
  const totalGameXP = useGameStore((s) => s.totalGameXP);

  const handleGenerate = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    generateWeeklyChallenge();
  };

  const handleClaim = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    claimWeeklyReward();
  };

  const pct = weeklyChallenge
    ? (weeklyChallenge.current / Math.max(1, weeklyChallenge.target)) * 100
    : 0;

  return (
    <ScreenScroll>
      <EditorialHeader
        eyebrow="Momentum & Mastery"
        title="Challenges"
        subtitle="Weekly targets, streak records, and mini-game XP."
      />

      <SurfaceCard accentBorder>
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <Trophy color={colors.accent} size={20} />
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {weeklyChallenge ? weeklyChallenge.title : 'No Active Weekly Challenge'}
            </Text>
          </View>
          {weeklyChallenge ? <GoldPill label={`+${weeklyChallenge.xpReward} XP`} /> : null}
        </View>

        {weeklyChallenge ? (
          <>
            <Text style={[styles.bodyMuted, { color: colors.textMuted }]}>
              {weeklyChallenge.description}
            </Text>
            <ProgressBar progress={pct} />
            <Text style={[styles.caption, { color: colors.textSecondary }]}>
              Progress: {weeklyChallenge.current} / {weeklyChallenge.target}
            </Text>
            {weeklyChallenge.completed && !weeklyChallenge.claimed ? (
              <PrimaryButton label="Claim Weekly Reward" onPress={handleClaim} />
            ) : weeklyChallenge.claimed ? (
              <PrimaryButton label="New Weekly Challenge" variant="outline" onPress={handleGenerate} />
            ) : null}
          </>
        ) : (
          <>
            <Text style={[styles.bodyMuted, { color: colors.textMuted }]}>
              Generate a 7-day challenge to earn bonus XP.
            </Text>
            <PrimaryButton label="Start Weekly Challenge" onPress={handleGenerate} />
          </>
        )}
      </SurfaceCard>

      <View style={styles.rowGap}>
        <SurfaceCard style={styles.halfCard}>
          <Flame color={colors.accent} size={20} />
          <Text style={[styles.statVal, { color: colors.text }]}>{longestStreak}d</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>Longest Streak</Text>
        </SurfaceCard>

        <SurfaceCard style={styles.halfCard}>
          <Gamepad2 color={colors.sky} size={20} />
          <Text style={[styles.statVal, { color: colors.text }]}>{totalGamesPlayed}</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Games ({totalGameXP} XP)
          </Text>
        </SurfaceCard>
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: PolymindTheme.spacing.sm,
  },
  halfCard: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.lg,
    fontWeight: '700',
  },
  bodyMuted: {
    fontSize: PolymindTypography.size.sm,
    lineHeight: 20,
  },
  caption: {
    fontSize: PolymindTypography.size.xs,
  },
  statVal: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size['2xl'],
    fontWeight: '700',
  },
});
