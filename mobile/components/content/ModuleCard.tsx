import { memo } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PolymindTheme } from '@/constants/Theme';
import {
  IMAGE_BLURHASH,
  moduleImageSource,
  type CatalogModule,
} from '@/src/services/content';

interface ModuleCardProps {
  module: CatalogModule;
  onPress: (module: CatalogModule) => void;
}

export const ModuleCard = memo(function ModuleCard({ module, onPress }: ModuleCardProps) {
  const locked = !module.isAvailable;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${module.title}. ${module.lessonCount} lessons.`}
      disabled={locked}
      onPress={() => onPress(module)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, locked && styles.locked]}
    >
      <View style={styles.imageWrap}>
        <Image
          source={moduleImageSource(module.id, module.imageKey)}
          placeholder={IMAGE_BLURHASH}
          contentFit="cover"
          transition={250}
          style={styles.image}
        />
        <View style={styles.categoryPill}>
          <Text numberOfLines={1} style={styles.categoryText}>
            {module.categoryName}
          </Text>
        </View>
        {locked ? (
          <View style={styles.lockedBadge}>
            <Text style={styles.lockedText}>Coming soon</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text numberOfLines={2} style={styles.title}>
          {module.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {module.subtitle}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{module.levelCount} levels</Text>
          <View style={styles.dot} />
          <Text style={styles.meta}>{module.lessonCount} lessons</Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: PolymindTheme.colors.surface,
    borderRadius: PolymindTheme.radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: PolymindTheme.colors.border,
    overflow: 'hidden',
    marginBottom: PolymindTheme.spacing.md,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  locked: {
    opacity: 0.62,
  },
  imageWrap: {
    height: 118,
    backgroundColor: PolymindTheme.colors.surfaceElevated,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  categoryPill: {
    position: 'absolute',
    left: PolymindTheme.spacing.sm,
    top: PolymindTheme.spacing.sm,
    maxWidth: '78%',
    paddingHorizontal: PolymindTheme.spacing.sm,
    paddingVertical: 3,
    borderRadius: PolymindTheme.radius.full,
    backgroundColor: 'rgba(10, 10, 15, 0.72)',
  },
  categoryText: {
    color: PolymindTheme.colors.text,
    fontSize: 10,
    fontWeight: '600',
  },
  lockedBadge: {
    position: 'absolute',
    right: PolymindTheme.spacing.sm,
    bottom: PolymindTheme.spacing.sm,
    paddingHorizontal: PolymindTheme.spacing.sm,
    paddingVertical: 3,
    borderRadius: PolymindTheme.radius.full,
    backgroundColor: PolymindTheme.colors.amberSoft,
  },
  lockedText: {
    color: PolymindTheme.colors.amber,
    fontSize: 10,
    fontWeight: '700',
  },
  body: {
    padding: PolymindTheme.spacing.md,
  },
  title: {
    color: PolymindTheme.colors.text,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  subtitle: {
    color: PolymindTheme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: PolymindTheme.spacing.sm,
    gap: 6,
  },
  meta: {
    color: PolymindTheme.colors.textMuted,
    fontSize: 11,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: PolymindTheme.colors.border,
  },
});
