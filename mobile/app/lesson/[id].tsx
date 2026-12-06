import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, ChevronUp } from 'lucide-react-native';

import { Markdown } from '@/components/content/Markdown';
import { QuizCard } from '@/components/content/QuizCard';
import { PrimaryButton, usePolymindColors } from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography } from '@/constants/Theme';
import { useModuleContent } from '@/hooks/useModuleContent';
import { useProgressStore } from '@/services/sync';
import {
  IMAGE_BLURHASH,
  levelImageSource,
  notifyLessonCompleted,
  type MobileLevel,
  type MobileModuleContent,
  type PathwayLesson,
} from '@/src/services/content';
import { buildLessonReelCards, type ReelCard } from '@/src/services/content/cardStack';

const AUTO_NEXT_SECONDS = 5;

function findLessonPosition(
  module: MobileModuleContent,
  lessonId: string,
  levelId?: string
): {
  level: MobileLevel;
  lesson: PathwayLesson;
  lessonNumber: number;
  totalLessons: number;
  next: { lesson: PathwayLesson; levelId: string } | null;
} | null {
  let count = 0;
  let found: { level: MobileLevel; lesson: PathwayLesson; lessonNumber: number } | null = null;
  let next: { lesson: PathwayLesson; levelId: string } | null = null;

  for (const lvl of module.levels) {
    for (const l of lvl.lessons) {
      count += 1;
      if (found && !next) {
        next = { lesson: l, levelId: lvl.id };
      }
      if (!found && l.id === lessonId && (!levelId || lvl.id === levelId)) {
        found = { level: lvl, lesson: l, lessonNumber: count };
      }
    }
  }

  if (!found) return null;
  return { ...found, totalLessons: count, next };
}

export default function LessonReaderScreen() {
  const colors = usePolymindColors();
  const params = useLocalSearchParams<{
    id?: string | string[];
    moduleId?: string | string[];
    levelId?: string | string[];
  }>();
  const lessonId = Array.isArray(params.id) ? params.id[0] : params.id;
  const moduleId = Array.isArray(params.moduleId) ? params.moduleId[0] : params.moduleId;
  const levelId = Array.isArray(params.levelId) ? params.levelId[0] : params.levelId;

  const { module, loading, error, reload } = useModuleContent(moduleId);
  const updateLessonProgress = useProgressStore((s) => s.updateLessonProgress);
  const completedLessons = useProgressStore((s) => s.userProgress.lessonsCompleted);

  const [pageHeight, setPageHeight] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [markedDone, setMarkedDone] = useState(false);
  const [stayHere, setStayHere] = useState(false);
  const [countdown, setCountdown] = useState(AUTO_NEXT_SECONDS);

  const listRef = useRef<FlatList<ReelCard>>(null);

  const position = useMemo(() => {
    if (!module || !lessonId) return null;
    return findLessonPosition(module, lessonId, levelId);
  }, [lessonId, levelId, module]);

  const cards = useMemo(() => {
    if (!position) return [];
    return buildLessonReelCards(position.lesson);
  }, [position]);

  // Reset reader state when lesson changes
  useEffect(() => {
    setActiveIndex(0);
    setMarkedDone(false);
    setStayHere(false);
    setCountdown(AUTO_NEXT_SECONDS);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [lessonId]);

  // Record last viewed lesson for the Continue tab
  useEffect(() => {
    if (position && moduleId) {
      updateLessonProgress(position.lesson.id, moduleId, moduleId, activeIndex);
    }
  }, [activeIndex, moduleId, position, updateLessonProgress]);

  const endIndex = Math.max(0, cards.length - 1);
  const atEnd = cards.length > 0 && activeIndex === endIndex;

  // Auto-mark completed when reaching the last card (EndCard)
  useEffect(() => {
    if (!atEnd || markedDone || !position) return;
    setMarkedDone(true);
    if (!completedLessons.includes(position.lesson.id)) {
      void notifyLessonCompleted({
        lessonId: position.lesson.id,
        moduleId: moduleId ?? '',
        levelId: position.level.id,
        lessonTitle: position.lesson.title,
        xpEarned: position.lesson.xpReward,
        completedAt: new Date().toISOString(),
      });
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [atEnd, completedLessons, markedDone, position]);

  // 5-second auto-advance countdown on EndCard
  useEffect(() => {
    if (!atEnd || stayHere || !position?.next || !moduleId) return;
    if (countdown <= 0) {
      router.replace(
        `/lesson/${position.next.lesson.id}?moduleId=${moduleId}&levelId=${position.next.levelId}`
      );
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [atEnd, countdown, moduleId, position?.next, stayHere]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = Math.round(e.nativeEvent.layout.height);
    if (h > 0 && h !== pageHeight) setPageHeight(h);
  };

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageHeight <= 0) return;
      const idx = Math.round(e.nativeEvent.contentOffset.y / pageHeight);
      const clamped = Math.max(0, Math.min(idx, endIndex));
      if (clamped !== activeIndex) {
        setActiveIndex(clamped);
      }
    },
    [activeIndex, endIndex, pageHeight]
  );

  const renderCard = useCallback(
    ({ item, index }: { item: ReelCard; index: number }) => {
      if (!position || pageHeight <= 0) return null;
      const { lesson, level, lessonNumber, totalLessons, next } = position;
      const contentCount = Math.max(1, cards.length - 1);

      if (item.type === 'end') {
        return (
          <View style={[styles.cardPage, { height: pageHeight, backgroundColor: colors.bg }]}>
            <View style={styles.endWrap}>
              {/* Ornamental Diamond Divider */}
              <View style={styles.ornamentRow}>
                <View style={[styles.ornamentLine, { backgroundColor: colors.accent }]} />
                <Text style={[styles.ornamentDiamond, { color: colors.accent }]}>◇</Text>
                <View style={[styles.ornamentLine, { backgroundColor: colors.accent }]} />
              </View>

              <Text style={[styles.endKicker, { color: colors.text2 }]}>
                Lesson {lessonNumber} of {totalLessons}, finished
              </Text>
              <Text style={[styles.endTitle, { color: colors.heading }]}>{lesson.title}</Text>

              {item.body ? (
                <Text style={[styles.endQuote, { color: colors.text }]}>“{item.body}”</Text>
              ) : null}

              {next ? (
                <View style={[styles.nextBox, { borderColor: colors.rule }]}>
                  <Text style={[styles.nextLabel, { color: colors.accent }]}>Up next</Text>
                  <Text style={[styles.nextTitle, { color: colors.heading }]}>
                    {next.lesson.title}
                  </Text>
                  {!stayHere ? (
                    <View style={styles.countdownRow}>
                      <Text style={[styles.countdownText, { color: colors.text2 }]}>
                        Opens in {countdown}s.{' '}
                      </Text>
                      <Pressable onPress={() => setStayHere(true)}>
                        <Text style={[styles.stayLink, { color: colors.text, borderColor: colors.accent }]}>
                          Stay here
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Text style={[styles.countdownText, { color: colors.text2 }]}>
                      Auto-open paused.
                    </Text>
                  )}
                  <View style={styles.nextBtnWrap}>
                    <PrimaryButton
                      label="Open next lesson"
                      onPress={() =>
                        router.replace(
                          `/lesson/${next.lesson.id}?moduleId=${moduleId}&levelId=${next.levelId}`
                        )
                      }
                    />
                  </View>
                </View>
              ) : (
                <View style={[styles.nextBox, { borderColor: colors.rule }]}>
                  <Text style={[styles.nextLabel, { color: colors.accent }]}>Book complete</Text>
                  <Text style={[styles.nextTitle, { color: colors.heading }]}>
                    You finished {module?.title}
                  </Text>
                  <View style={styles.nextBtnWrap}>
                    <PrimaryButton
                      label="Back to book"
                      onPress={() => router.replace(`/module/${moduleId}`)}
                    />
                  </View>
                </View>
              )}
            </View>
          </View>
        );
      }

      return (
        <View style={[styles.cardPage, { height: pageHeight, backgroundColor: colors.surface }]}>
          <ScrollView
            style={styles.cardScroll}
            contentContainerStyle={styles.cardScrollContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {item.type === 'overview' ? (
              <>
                <Image
                  source={levelImageSource(level.id, moduleId)}
                  placeholder={IMAGE_BLURHASH}
                  contentFit="cover"
                  style={[styles.overviewPlate, { backgroundColor: colors.surface2 }]}
                />
                <Text style={[styles.readMeta, { color: colors.text2 }]}>
                  {lesson.duration} min read · +{lesson.xpReward} XP
                </Text>
                <Text style={[styles.lessonHeading, { color: colors.heading }]}>
                  {item.title}
                </Text>
                <Text style={[styles.leadBody, { color: colors.text }]}>{item.body}</Text>
              </>
            ) : item.type === 'quiz' && item.quiz ? (
              <View style={styles.quizWrap}>
                <Text style={[styles.cardEyebrow, { color: colors.accent }]}>QUICK CHECK</Text>
                <QuizCard quiz={item.quiz} />
              </View>
            ) : (
              <View style={styles.contentWrap}>
                {item.type === 'takeaway' || item.type === 'action' ? (
                  <Text style={[styles.cardEyebrow, { color: colors.accent }]}>
                    {item.title.toUpperCase()}
                  </Text>
                ) : item.title ? (
                  <Text style={[styles.sectionHeading, { color: colors.heading }]}>
                    {item.title}
                  </Text>
                ) : null}
                <Markdown content={item.body} />
              </View>
            )}
          </ScrollView>

          {/* Bottom Folio Card Counter */}
          <View style={[styles.cardFooter, { borderTopColor: colors.rule }]}>
            <Text style={[styles.folioCounter, { color: colors.text2 }]}>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>{index + 1}</Text> of{' '}
              {contentCount}
            </Text>
            {index === 0 ? (
              <View style={styles.swipeHint}>
                <ChevronUp color={colors.text2} size={15} />
                <Text style={[styles.swipeHintText, { color: colors.text2 }]}>
                  Swipe up for the next card
                </Text>
              </View>
            ) : (
              <Pressable
                onPress={() =>
                  listRef.current?.scrollToIndex({ index: Math.min(index + 1, endIndex), animated: true })
                }
                style={styles.swipeHint}
              >
                <Text style={[styles.swipeHintText, { color: colors.accent }]}>Next</Text>
                <ArrowRight color={colors.accent} size={14} />
              </Pressable>
            )}
          </View>
        </View>
      );
    },
    [
      cards.length,
      colors,
      countdown,
      endIndex,
      module?.title,
      moduleId,
      pageHeight,
      position,
      stayHere,
    ]
  );

  if (loading && !module) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: 'Reading' }} />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (error || !position) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: 'Reading' }} />
        <Text style={[styles.endTitle, { color: colors.heading }]}>Lesson unavailable</Text>
        <PrimaryButton label="Try again" onPress={reload} />
      </View>
    );
  }

  const progressRatio = endIndex > 0 ? activeIndex / endIndex : 1;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]} onLayout={handleLayout}>
      <Stack.Screen
        options={{
          title: position.lesson.title,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />

      {/* Top 2px Folio Progress Line */}
      <View style={[styles.topProgressTrack, { backgroundColor: colors.rule }]}>
        <View
          style={[
            styles.topProgressFill,
            { width: `${Math.round(progressRatio * 100)}%`, backgroundColor: colors.accent },
          ]}
        />
      </View>

      {pageHeight > 0 ? (
        <FlatList
          ref={listRef}
          data={cards}
          keyExtractor={(c) => c.id}
          renderItem={renderCard}
          pagingEnabled
          snapToInterval={pageHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          getItemLayout={(_, index) => ({
            length: pageHeight,
            offset: pageHeight * index,
            index,
          })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: PolymindTheme.spacing.lg,
    gap: 12,
  },
  topProgressTrack: {
    height: 2,
    width: '100%',
  },
  topProgressFill: {
    height: '100%',
  },
  cardPage: {
    width: '100%',
    justifyContent: 'space-between',
  },
  cardScroll: {
    flex: 1,
  },
  cardScrollContent: {
    padding: PolymindTheme.spacing.lg,
    paddingBottom: PolymindTheme.spacing.xl,
    justifyContent: 'center',
    flexGrow: 1,
  },
  overviewPlate: {
    width: '100%',
    aspectRatio: 3 / 2,
    borderRadius: 2,
    marginBottom: 16,
  },
  readMeta: {
    fontSize: 13,
    marginBottom: 8,
  },
  lessonHeading: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 28,
    fontWeight: '400',
    lineHeight: 34,
    marginBottom: 14,
  },
  leadBody: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 18,
    lineHeight: 28,
  },
  contentWrap: {
    gap: 12,
  },
  quizWrap: {
    gap: 12,
  },
  cardEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  sectionHeading: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 22,
    fontWeight: '500',
    lineHeight: 28,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PolymindTheme.spacing.lg,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  folioCounter: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 14,
    fontStyle: 'italic',
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  swipeHintText: {
    fontSize: 13,
    fontWeight: '600',
  },
  endWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: PolymindTheme.spacing.lg,
    gap: 12,
  },
  ornamentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 6,
  },
  ornamentLine: {
    width: 44,
    height: 1,
  },
  ornamentDiamond: {
    fontSize: 14,
  },
  endKicker: {
    textAlign: 'center',
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 15,
    fontStyle: 'italic',
  },
  endTitle: {
    textAlign: 'center',
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 24,
    fontWeight: '500',
    lineHeight: 30,
  },
  endQuote: {
    textAlign: 'center',
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 18,
    fontStyle: 'italic',
    lineHeight: 26,
    marginVertical: 8,
  },
  nextBox: {
    marginTop: 12,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  nextLabel: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 14,
    fontStyle: 'italic',
  },
  nextTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 18,
    fontWeight: '500',
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  countdownText: {
    fontSize: 14,
  },
  stayLink: {
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  nextBtnWrap: {
    marginTop: 10,
  },
});
