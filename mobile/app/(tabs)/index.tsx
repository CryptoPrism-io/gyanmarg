import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';

import { usePolymindColors } from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography, getClothColors } from '@/constants/Theme';
import { useCatalog } from '@/hooks/useCatalog';
import {
  IMAGE_BLURHASH,
  moduleImageSource,
  type CatalogModule,
} from '@/services/content';
import { useProgressStore } from '@/services/sync';

type LibraryViewMode = 'list' | 'grid' | 'spines';
type LibraryFilter = 'all' | 'reading' | 'done';

const DAILY_QUOTES = [
  { text: 'The best way to predict the future is to create it.', by: 'Peter Drucker' },
  { text: 'We suffer more often in imagination than in reality.', by: 'Seneca' },
  { text: 'An investment in knowledge pays the best interest.', by: 'Benjamin Franklin' },
  { text: 'Simplicity is about subtracting the obvious and adding the meaningful.', by: 'John Maeda' },
];

interface CollectionSection {
  id: string;
  name: string;
  books: { module: CatalogModule; index: number }[];
}

export default function LibraryScreen() {
  const colors = usePolymindColors();
  const cloth = getClothColors(colors.isDark);
  const { catalog, isRefreshing, refresh } = useCatalog();
  const completedLessons = useProgressStore((s) => s.userProgress.lessonsCompleted);
  const lastViewed = useProgressStore((s) => s.lastViewedLesson);

  const [viewMode, setViewMode] = useState<LibraryViewMode>('list');
  const [filter, setFilter] = useState<LibraryFilter>('all');

  const dayIndex = Math.floor(Date.now() / 86_400_000) % DAILY_QUOTES.length;
  const quote = DAILY_QUOTES[dayIndex];

  const availableModules = useMemo(
    () => catalog.modules.filter((m) => m.isAvailable).sort((a, b) => a.number - b.number),
    [catalog.modules]
  );

  const totalLessons = useMemo(
    () => availableModules.reduce((acc, m) => acc + m.lessonCount, 0),
    [availableModules]
  );

  const collections = useMemo<CollectionSection[]>(() => {
    const byCat = new Map<string, CollectionSection>();
    for (const mod of availableModules) {
      if (filter === 'reading' && lastViewed?.moduleId !== mod.id) continue;
      if (filter === 'done' && completedLessons.length === 0) continue;

      const existing = byCat.get(mod.categoryId) ?? {
        id: mod.categoryId,
        name: mod.categoryName,
        books: [],
      };
      existing.books.push({ module: mod, index: existing.books.length + 1 });
      byCat.set(mod.categoryId, existing);
    }
    return [...byCat.values()];
  }, [availableModules, completedLessons.length, filter, lastViewed?.moduleId]);

  const openModule = useCallback((mod: CatalogModule) => {
    router.push(`/module/${mod.id}`);
  }, []);

  const renderCollection = useCallback(
    ({ item: section }: { item: CollectionSection }) => (
      <View style={styles.section}>
        <View style={[styles.collectionHead, { borderBottomColor: colors.text }]}>
          <Text style={[styles.collectionTitle, { color: colors.heading }]}>{section.name}</Text>
          <Text style={[styles.collectionCount, { color: colors.accent }]}>
            {section.books.length} {section.books.length === 1 ? 'book' : 'books'}
          </Text>
        </View>

        {viewMode === 'list' ? (
          <View>
            {section.books.map(({ module: mod, index }) => (
              <Pressable
                key={mod.id}
                onPress={() => openModule(mod)}
                style={({ pressed }) => [
                  styles.listRow,
                  { borderBottomColor: colors.rule, opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Text style={[styles.rowIdx, { color: colors.text2 }]}>{index}</Text>
                <Image
                  source={moduleImageSource(mod.id, mod.imageKey)}
                  placeholder={IMAGE_BLURHASH}
                  contentFit="cover"
                  style={[styles.listThumb, { backgroundColor: colors.surface2 }]}
                />
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={2}>
                    {mod.title}
                  </Text>
                  <Text style={[styles.rowMeta, { color: colors.text2 }]}>
                    {mod.lessonCount} lessons · {mod.levelCount} levels
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        {viewMode === 'grid' ? (
          <View style={styles.gridWrap}>
            {section.books.map(({ module: mod }) => (
              <Pressable
                key={mod.id}
                onPress={() => openModule(mod)}
                style={({ pressed }) => [styles.gridCard, pressed && { opacity: 0.7 }]}
              >
                <Image
                  source={moduleImageSource(mod.id, mod.imageKey)}
                  placeholder={IMAGE_BLURHASH}
                  contentFit="cover"
                  style={[styles.gridThumb, { backgroundColor: colors.surface2 }]}
                />
                <Text style={[styles.gridTitle, { color: colors.text }]} numberOfLines={2}>
                  {mod.title}
                </Text>
                <Text style={[styles.rowMeta, { color: colors.text2 }]}>
                  {mod.lessonCount} lessons
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {viewMode === 'spines' ? (
          <View style={styles.spinesWrap}>
            {section.books.map(({ module: mod, index }) => {
              const bg = cloth.bg[index % cloth.bg.length];
              return (
                <Pressable
                  key={mod.id}
                  onPress={() => openModule(mod)}
                  style={({ pressed }) => [
                    styles.spine,
                    { backgroundColor: bg, opacity: pressed ? 0.75 : 1 },
                  ]}
                >
                  <Text style={[styles.spineText, { color: cloth.text }]} numberOfLines={1}>
                    {mod.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    ),
    [cloth, colors, openModule, viewMode]
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.bg }}
      data={collections}
      keyExtractor={(c) => c.id}
      renderItem={renderCollection}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={5}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => refresh(true)}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[styles.pageTitle, { color: colors.heading }]}>The library</Text>
          <Text style={[styles.pageSub, { color: colors.text2 }]}>
            {availableModules.length} modules on {collections.length} shelves.{' '}
            {totalLessons.toLocaleString()} lessons, read your way.
          </Text>

          {/* Quote of the day */}
          <View style={[styles.quoteBox, { borderColor: colors.rule }]}>
            <Text style={[styles.quoteLabel, { color: colors.text2 }]}>Quote of the day</Text>
            <Text style={[styles.quoteText, { color: colors.text }]}>“{quote.text}”</Text>
            <Text style={[styles.quoteBy, { color: colors.text2 }]}>{quote.by}</Text>
          </View>

          {/* View Tabs & Filter Chips */}
          <View style={[styles.controlsBar, { borderBottomColor: colors.rule }]}>
            <View style={styles.viewTabs}>
              {(['list', 'grid', 'spines'] as LibraryViewMode[]).map((mode) => {
                const active = viewMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setViewMode(mode)}
                    style={[
                      styles.viewTab,
                      { borderBottomColor: active ? colors.accent : 'transparent' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.viewTabText,
                        { color: active ? colors.text : colors.text2 },
                      ]}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {(['all', 'reading', 'done'] as LibraryFilter[]).map((f) => {
                const active = filter === f;
                return (
                  <Pressable
                    key={f}
                    onPress={() => setFilter(f)}
                    style={[
                      styles.filterChip,
                      {
                        borderColor: active ? colors.accent : colors.rule,
                        backgroundColor: active ? colors.amberSoft : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        { color: active ? colors.accent : colors.text2 },
                      ]}
                    >
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      }
      ListEmptyComponent={
        <Text style={[styles.empty, { color: colors.text2 }]}>
          No books match this filter yet.
        </Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: PolymindTheme.spacing.md,
    paddingBottom: PolymindTheme.spacing.xl,
  },
  header: {
    paddingTop: PolymindTheme.spacing.md,
    gap: 10,
  },
  pageTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 32,
    fontWeight: '400',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 15,
    lineHeight: 22,
  },
  quoteBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    marginTop: 6,
    gap: 6,
  },
  quoteLabel: {
    fontSize: 12,
  },
  quoteText: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 18,
    fontStyle: 'italic',
    lineHeight: 25,
  },
  quoteBy: {
    fontSize: 14,
  },
  controlsBar: {
    marginTop: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 10,
    gap: 10,
  },
  viewTabs: {
    flexDirection: 'row',
    gap: 18,
  },
  viewTab: {
    paddingVertical: 6,
    borderBottomWidth: 2,
  },
  viewTabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: PolymindTheme.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    paddingTop: 24,
  },
  collectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  collectionTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 19,
    fontWeight: '500',
  },
  collectionCount: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 14,
    fontStyle: 'italic',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  rowIdx: {
    width: 22,
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 13,
    fontStyle: 'italic',
  },
  listThumb: {
    width: 40,
    height: 50,
    borderRadius: 2,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 17,
    fontWeight: '500',
    lineHeight: 22,
  },
  rowMeta: {
    fontSize: 13,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 14,
  },
  gridCard: {
    width: '47%',
    gap: 6,
  },
  gridThumb: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: 2,
  },
  gridTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 15,
    fontWeight: '500',
  },
  spinesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 14,
  },
  spine: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 2,
  },
  spineText: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 13,
    fontWeight: '600',
  },
  empty: {
    paddingVertical: 32,
    textAlign: 'center',
    fontSize: 15,
  },
});
