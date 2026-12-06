import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Search as SearchIcon, X } from 'lucide-react-native';

import { usePolymindColors } from '@/components/ui/PolymindUI';
import { PolymindTheme, PolymindTypography } from '@/constants/Theme';
import { useCatalog } from '@/hooks/useCatalog';
import { IMAGE_BLURHASH, moduleImageSource, type CatalogModule } from '@/services/content';

export default function SearchScreen() {
  const colors = usePolymindColors();
  const { catalog } = useCatalog();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const available = catalog.modules.filter((m) => m.isAvailable);
    if (!needle) return available.slice(0, 20);
    return available.filter((m) =>
      `${m.title} ${m.subtitle} ${m.categoryName}`.toLowerCase().includes(needle)
    );
  }, [catalog.modules, query]);

  const renderItem = ({ item }: { item: CatalogModule }) => (
    <Pressable
      onPress={() => router.push(`/module/${item.id}`)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.rule, opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <Image
        source={moduleImageSource(item.id, item.imageKey)}
        placeholder={IMAGE_BLURHASH}
        contentFit="cover"
        style={[styles.thumb, { backgroundColor: colors.surface2 }]}
      />
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.rowMeta, { color: colors.text2 }]} numberOfLines={1}>
          {item.categoryName} · {item.lessonCount} lessons
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.heading }]}>Search</Text>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.rule },
          ]}
        >
          <SearchIcon color={colors.text2} size={17} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search books, topics, disciplines"
            placeholderTextColor={colors.text2}
            style={[styles.input, { color: colors.text }]}
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X color={colors.text2} size={16} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <FlatList
        data={results}
        keyExtractor={(m) => m.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.text2 }]}>
            No books match “{query}”.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: PolymindTheme.spacing.md,
    gap: 12,
  },
  title: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size['3xl'],
    fontWeight: '400',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: PolymindTheme.radius.md,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: PolymindTypography.size.base,
  },
  listContent: {
    paddingHorizontal: PolymindTheme.spacing.md,
    paddingBottom: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  thumb: {
    width: 40,
    height: 50,
    borderRadius: PolymindTheme.radius.xs,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: 17,
    fontWeight: '500',
  },
  rowMeta: {
    fontSize: 13,
  },
  empty: {
    paddingVertical: 24,
    textAlign: 'center',
    fontSize: PolymindTypography.size.base,
  },
});
