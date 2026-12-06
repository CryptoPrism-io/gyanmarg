import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BookOpen } from 'lucide-react-native';
import {
  EditorialHeader,
  PrimaryButton,
  ScreenScroll,
  SurfaceCard,
  usePolymindColors,
} from '@/components/ui/PolymindUI';
import { PolymindTypography } from '@/constants/Theme';
import { useCatalog } from '@/hooks/useCatalog';
import { useProgressStore } from '@/services/sync';

export default function ContinueScreen() {
  const colors = usePolymindColors();
  const { catalog } = useCatalog();
  const lastViewed = useProgressStore((s) => s.lastViewedLesson);
  const completedCount = useProgressStore((s) => s.userProgress.lessonsCompleted.length);

  const lastModule = lastViewed
    ? catalog.modules.find((m) => m.id === lastViewed.moduleId)
    : undefined;

  return (
    <ScreenScroll>
      <EditorialHeader
        eyebrow="Reading Now"
        title="Continue"
        subtitle="Pick up right where you left off."
      />

      {lastViewed ? (
        <SurfaceCard accentBorder>
          <View style={styles.rowGap}>
            <BookOpen color={colors.accent} size={20} />
            <Text style={[styles.moduleTitle, { color: colors.heading }]}>
              {lastModule?.title ?? lastViewed.moduleId}
            </Text>
          </View>
          <Text style={[styles.meta, { color: colors.text2 }]}>
            Lesson {lastViewed.lessonId} · {completedCount} lessons finished overall
          </Text>
          <PrimaryButton
            label="Continue reading"
            onPress={() =>
              router.push(`/lesson/${lastViewed.lessonId}?moduleId=${lastViewed.moduleId}`)
            }
          />
          {lastModule ? (
            <PrimaryButton
              label="Open book contents"
              variant="outline"
              onPress={() => router.push(`/module/${lastModule.id}`)}
            />
          ) : null}
        </SurfaceCard>
      ) : (
        <SurfaceCard>
          <View style={styles.emptyWrap}>
            <BookOpen color={colors.accent} size={28} />
            <Text style={[styles.emptyTitle, { color: colors.heading }]}>
              Open any lesson and it waits here
            </Text>
            <Text style={[styles.emptySub, { color: colors.text2 }]}>
              Choose a book from the Library to begin your first lesson.
            </Text>
            <PrimaryButton label="Go to Library" onPress={() => router.push('/(tabs)')} />
          </View>
        </SurfaceCard>
      )}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moduleTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.xl,
    fontWeight: '600',
    flex: 1,
  },
  meta: {
    fontSize: PolymindTypography.size.sm,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size.xl,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: PolymindTypography.size.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
});
