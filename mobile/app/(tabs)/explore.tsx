import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Search } from 'lucide-react-native';

import { PolymindTheme } from '@/constants/Theme';
import { ModuleCard } from '@/components/content/ModuleCard';
import { useCatalog } from '@/hooks/useCatalog';
import type { CatalogModule } from '@/src/services/content';

export default function ExploreScreen() {
  const { catalog, isRefreshing, refresh } = useCatalog();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [query, setQuery] = useState('');

  const categories = useMemo(
    () =>
      catalog.categories.filter((category) =>
        catalog.modules.some((module) => module.categoryId === category.id),
      ),
    [catalog],
  );

  const modules = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return catalog.modules
      .filter((module) => {
        if (selectedCategory !== 'all' && module.categoryId !== selectedCategory) {
          return false;
        }
        if (!needle) return true;
        return `${module.title} ${module.subtitle} ${module.categoryName}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => a.number - b.number);
  }, [catalog.modules, query, selectedCategory]);

  const openModule = useCallback((module: CatalogModule) => {
    if (!module.isAvailable) return;
    router.push(`/module/${module.id}`);
  }, []);

  const renderModuleItem = useCallback(
    ({ item }: { item: CatalogModule }) => (
      <ModuleCard module={item} onPress={openModule} />
    ),
    [openModule],
  );

  return (
    <FlatList
      data={modules}
      keyExtractor={(module) => module.id}
      numColumns={2}
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={5}
      updateCellsBatchingPeriod={50}
      removeClippedSubviews
      columnWrapperStyle={styles.column}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => refresh(true)}
          tintColor={PolymindTheme.colors.amber}
          colors={[PolymindTheme.colors.amber]}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.kicker}>INFINITE LIBRARY</Text>
          <Text style={styles.title}>Explore</Text>
          <Text style={styles.subtitle}>
            {catalog.modules.filter((module) => module.isAvailable).length} modules
            {' · '}
            {catalog.modules.reduce((total, module) => total + module.lessonCount, 0)} lessons
          </Text>

          <View style={styles.searchBox}>
            <Search color={PolymindTheme.colors.textMuted} size={18} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search modules, skills, ideas"
              placeholderTextColor={PolymindTheme.colors.textMuted}
              style={styles.searchInput}
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            <CategoryChip
              label="All"
              icon="✨"
              active={selectedCategory === 'all'}
              onPress={() => setSelectedCategory('all')}
            />
            {categories.map((category) => (
              <CategoryChip
                key={category.id}
                label={category.name}
                icon={category.icon}
                active={selectedCategory === category.id}
                onPress={() => setSelectedCategory(category.id)}
              />
            ))}
          </ScrollView>

          {modules.length === 0 ? (
            <Text style={styles.empty}>No modules match that search.</Text>
          ) : null}
        </View>
      }
      renderItem={renderModuleItem}
      ListFooterComponent={
        <Text style={styles.footer}>
          Content streams from CloudFront and is cached on device after first open.
        </Text>
      }
    />
  );
}

function CategoryChip({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && styles.chipPressed,
      ]}
    >
      <Text style={styles.chipIcon}>{icon}</Text>
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: PolymindTheme.spacing.xl,
    backgroundColor: PolymindTheme.colors.base,
  },
  header: {
    paddingHorizontal: PolymindTheme.spacing.md,
    paddingTop: PolymindTheme.spacing.md,
  },
  kicker: {
    color: PolymindTheme.colors.amber,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  title: {
    color: PolymindTheme.colors.text,
    fontSize: 30,
    fontWeight: '700',
    marginTop: 2,
  },
  subtitle: {
    color: PolymindTheme.colors.textMuted,
    fontSize: 13,
    marginTop: 2,
    marginBottom: PolymindTheme.spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: PolymindTheme.spacing.sm,
    paddingHorizontal: PolymindTheme.spacing.md,
    height: 44,
    borderRadius: PolymindTheme.radius.md,
    backgroundColor: PolymindTheme.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: PolymindTheme.colors.border,
  },
  searchInput: {
    flex: 1,
    color: PolymindTheme.colors.text,
    fontSize: 14,
    paddingVertical: 0,
  },
  chips: {
    gap: PolymindTheme.spacing.sm,
    paddingVertical: PolymindTheme.spacing.md,
    paddingRight: PolymindTheme.spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: PolymindTheme.radius.full,
    backgroundColor: PolymindTheme.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: PolymindTheme.colors.border,
    maxWidth: 220,
  },
  chipActive: {
    backgroundColor: PolymindTheme.colors.amberSoft,
    borderColor: PolymindTheme.colors.amber,
  },
  chipPressed: {
    opacity: 0.75,
  },
  chipIcon: {
    fontSize: 13,
  },
  chipText: {
    color: PolymindTheme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: PolymindTheme.colors.amber,
  },
  column: {
    gap: PolymindTheme.spacing.md,
    paddingHorizontal: PolymindTheme.spacing.md,
  },
  empty: {
    color: PolymindTheme.colors.textMuted,
    fontSize: 14,
    paddingVertical: PolymindTheme.spacing.lg,
    textAlign: 'center',
  },
  footer: {
    color: PolymindTheme.colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: PolymindTheme.spacing.xl,
    paddingTop: PolymindTheme.spacing.sm,
  },
});
