import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Check, Lock } from 'lucide-react-native';

import { PrimaryButton, usePolymindColors } from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography } from '@/constants/Theme';
import { useModuleContent } from '@/hooks/useModuleContent';
import { useProgressStore } from '@/services/sync';
import {
  IMAGE_BLURHASH,
  levelImageSource,
  moduleImageSource,
} from '@/src/services/content';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export default function ModuleDetailScreen() {
  const colors = usePolymindColors();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const moduleId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { catalogModule, module, loading, error, reload } = useModuleContent(moduleId);
  const completedIds = useProgressStore((s) => s.userProgress.lessonsCompleted);

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const levels = module?.levels ?? [];

  const { totalLessons, doneCount, firstResume } = useMemo(() => {
    let total = 0;
    let done = 0;
    let resume: { lessonId: string; levelId: string } | null = null;

    for (const lvl of levels) {
      for (const l of lvl.lessons) {
        total += 1;
        if (completedSet.has(l.id)) {
          done += 1;
        } else if (!resume) {
          resume = { lessonId: l.id, levelId: lvl.id };
        }
      }
    }
    if (!resume && levels[0]?.lessons[0]) {
      resume = { lessonId: levels[0].lessons[0].id, levelId: levels[0].id };
    }
    return { totalLessons: total, doneCount: done, firstResume: resume };
  }, [completedSet, levels]);

  if (loading && !module) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: catalogModule?.title ?? 'Book' }} />
        <ActivityIndicator color={colors.accent} />
        <Text style={[styles.centerText, { color: colors.text2 }]}>Opening book…</Text>
      </View>
    );
  }

  if (catalogModule && !catalogModule.isAvailable) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: catalogModule.title }} />
        <Lock color={colors.accent} size={28} />
        <Text style={[styles.centerTitle, { color: colors.heading }]}>{catalogModule.title}</Text>
        <Text style={[styles.centerText, { color: colors.text2 }]}>
          This module is still being written. Its lessons will appear here when ready.
        </Text>
      </View>
    );
  }

  if (error && !module) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: 'Book' }} />
        <Text style={[styles.centerTitle, { color: colors.heading }]}>Could not open book</Text>
        <Text style={[styles.centerText, { color: colors.text2 }]}>{error}</Text>
        <PrimaryButton label="Try again" onPress={reload} />
      </View>
    );
  }

  const title = module?.title ?? catalogModule?.title ?? 'Book';
  const subtitle = module?.subtitle ?? catalogModule?.subtitle ?? '';
  const plateNumber = catalogModule?.number ?? 1;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen
        options={{
          title,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />

      {/* Folio Centered Plate Header */}
      <View style={[styles.header, { borderBottomColor: colors.rule }]}>
        <Image
          source={moduleImageSource(moduleId ?? '', catalogModule?.imageKey)}
          placeholder={IMAGE_BLURHASH}
          contentFit="cover"
          style={[styles.coverPlate, { backgroundColor: colors.surface2 }]}
        />
        <Text style={[styles.plateCaption, { color: colors.text2 }]}>Plate {plateNumber}</Text>

        <Text style={[styles.bookTitle, { color: colors.heading }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.bookSubtitle, { color: colors.text2 }]}>{subtitle}</Text>
        ) : null}

        <Text style={[styles.bookMeta, { color: colors.text }]}>
          {totalLessons} lessons in {levels.length} levels
          {doneCount > 0 ? `, ${doneCount} read` : ''}
        </Text>

        {firstResume ? (
          <View style={styles.ctaWrap}>
            <PrimaryButton
              label={
                doneCount === 0
                  ? 'Start with lesson 1'
                  : doneCount === totalLessons
                    ? 'Read it again'
                    : 'Continue reading'
              }
              onPress={() =>
                router.push(
                  `/lesson/${firstResume.lessonId}?moduleId=${moduleId}&levelId=${firstResume.levelId}`
                )
              }
            />
          </View>
        ) : null}
      </View>

      {/* Folio Contents Section */}
      <View style={styles.contents}>
        <Text style={[styles.contentsLabel, { color: colors.text2 }]}>Contents</Text>

        {levels.map((level, lvlIdx) => {
          const levelDone = level.lessons.filter((l) => completedSet.has(l.id)).length;
          return (
            <View key={level.id} style={[styles.levelBlock, { borderBottomColor: colors.rule }]}>
              <Image
                source={levelImageSource(level.id, moduleId)}
                placeholder={IMAGE_BLURHASH}
                contentFit="cover"
                style={[styles.levelPlate, { backgroundColor: colors.surface2 }]}
              />

              <View style={styles.levelHead}>
                <Text style={[styles.roman, { color: colors.accent }]}>
                  {ROMAN[lvlIdx] ?? lvlIdx + 1}
                </Text>
                <Text style={[styles.levelTitle, { color: colors.heading }]}>{level.title}</Text>
                <Text style={[styles.levelCount, { color: colors.text2 }]}>
                  {levelDone}/{level.lessons.length}
                </Text>
              </View>

              {level.description ? (
                <Text style={[styles.levelDesc, { color: colors.text2 }]}>
                  {level.description}
                </Text>
              ) : null}

              <View style={styles.lessonList}>
                {level.lessons.map((lesson, idx) => {
                  const isDone = completedSet.has(lesson.id);
                  return (
                    <Pressable
                      key={lesson.id}
                      onPress={() =>
                        router.push(
                          `/lesson/${lesson.id}?moduleId=${moduleId}&levelId=${level.id}`
                        )
                      }
                      style={({ pressed }) => [
                        styles.lessonRow,
                        { borderTopColor: colors.rule, opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <Text style={[styles.lessonIdx, { color: colors.text2 }]}>{idx + 1}</Text>
                      <Text style={[styles.lessonTitle, { color: colors.text }]} numberOfLines={2}>
                        {lesson.title}
                      </Text>
                      {isDone ? (
                        <Check color={colors.accent} size={16} />
                      ) : (
                        <Text style={[styles.lessonDur, { color: colors.text2 }]}>
                          {lesson.duration}m
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: PolymindTheme.spacing.lg,
    gap: 12,
  },
  centerTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 22,
    textAlign: 'center',
  },
  centerText: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  scroll: {
    paddingHorizontal: PolymindTheme.spacing.md,
    paddingBottom: PolymindTheme.spacing.xl,
  },
  header: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 28,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  coverPlate: {
    width: 144,
    height: 180,
    borderRadius: 2,
  },
  plateCaption: {
    marginTop: 10,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 13,
    fontStyle: 'italic',
  },
  bookTitle: {
    marginTop: 18,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 30,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 34,
  },
  bookSubtitle: {
    marginTop: 8,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 17,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 23,
  },
  bookMeta: {
    marginTop: 14,
    fontSize: 14,
  },
  ctaWrap: {
    marginTop: 18,
    width: '100%',
    maxWidth: 260,
  },
  contents: {
    paddingTop: 24,
  },
  contentsLabel: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 15,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  levelBlock: {
    paddingVertical: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  levelPlate: {
    width: '100%',
    aspectRatio: 3 / 2,
    borderRadius: 2,
  },
  levelHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
  },
  roman: {
    width: 28,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 16,
    fontStyle: 'italic',
  },
  levelTitle: {
    flex: 1,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 26,
  },
  levelCount: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 14,
    fontStyle: 'italic',
  },
  levelDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  lessonList: {
    marginTop: 6,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  lessonIdx: {
    width: 24,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 13,
    fontStyle: 'italic',
  },
  lessonTitle: {
    flex: 1,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 16,
    lineHeight: 22,
  },
  lessonDur: {
    fontSize: 13,
  },
});
