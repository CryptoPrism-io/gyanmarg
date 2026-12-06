import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePolymindColors } from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography } from '@/constants/Theme';
import type { QuizQuestion } from '@polymind/core';

interface QuizCardProps {
  quiz: QuizQuestion;
  onCorrect?: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function QuizCard({ quiz, onCorrect }: QuizCardProps) {
  const colors = usePolymindColors();
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === quiz.correct;

  useEffect(() => {
    if (answered && isCorrect) onCorrect?.();
  }, [answered, isCorrect, onCorrect]);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.bg, borderColor: colors.rule },
      ]}
    >
      <Text style={[styles.kicker, { color: colors.accent }]}>
        CHECK YOUR UNDERSTANDING
      </Text>
      <Text style={[styles.question, { color: colors.heading }]}>
        {quiz.question}
      </Text>

      <View style={styles.options}>
        {quiz.options.map((option, index) => {
          const chosen = selected === index;
          const revealCorrect = answered && index === quiz.correct;
          const revealWrong = chosen && index !== quiz.correct;

          const borderColor = revealCorrect
            ? colors.success
            : revealWrong
              ? colors.danger
              : colors.rule;
          const bgColor = revealCorrect
            ? colors.amberSoft
            : revealWrong
              ? colors.coralSoft
              : colors.surface;

          return (
            <Pressable
              key={`${quiz.question}-${index}`}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              disabled={answered}
              onPress={() => setSelected(index)}
              style={({ pressed }) => [
                styles.option,
                { borderColor, backgroundColor: bgColor },
                pressed && !answered && { opacity: 0.75 },
              ]}
            >
              <View
                style={[
                  styles.letter,
                  {
                    borderColor: revealCorrect ? colors.success : colors.rule,
                    backgroundColor: colors.surface2,
                  },
                ]}
              >
                <Text style={[styles.letterText, { color: colors.text }]}>
                  {LETTERS[index] ?? index + 1}
                </Text>
              </View>
              <Text style={[styles.optionText, { color: colors.text }]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>

      {answered ? (
        <View style={[styles.feedback, { borderTopColor: colors.rule }]}>
          <Text
            style={[
              styles.feedbackTitle,
              { color: isCorrect ? colors.success : colors.danger },
            ]}
          >
            {isCorrect ? 'Correct' : 'Not quite'}
          </Text>
          <Text style={[styles.explanation, { color: colors.text2 }]}>
            {quiz.explanation}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: PolymindTheme.radius.md,
    borderWidth: 1,
    padding: PolymindTheme.spacing.md,
    gap: 12,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  question: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 19,
    fontWeight: '500',
    lineHeight: 26,
  },
  options: {
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: PolymindTheme.radius.sm,
    borderWidth: 1,
  },
  letter: {
    width: 26,
    height: 26,
    borderRadius: PolymindTheme.radius.xs,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: {
    fontSize: 12,
    fontWeight: '700',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  feedback: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 4,
  },
  feedbackTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 16,
    fontWeight: '600',
  },
  explanation: {
    fontSize: 14,
    lineHeight: 20,
  },
});
