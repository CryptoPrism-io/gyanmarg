import { type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type ViewStyle,
} from 'react-native';
import {
  FOLIO_PALETTES,
  PolymindTheme,
  PolymindTypography,
  getPolymindColors,
  type FolioPalette,
  type PolymindPaletteId,
} from '@/constants/Theme';
import { useUserStore } from '@/services/sync';

export function usePolymindColors(): FolioPalette {
  const theme = useUserStore((s) => s.settings.theme);
  const palette = useUserStore((s) => s.settings.palette);
  return getPolymindColors(theme, palette);
}

export function getPaletteById(id: PolymindPaletteId): FolioPalette {
  return FOLIO_PALETTES[id] ?? FOLIO_PALETTES.sepia;
}

export function ScreenScroll({
  children,
  contentContainerStyle,
}: {
  children: ReactNode;
  contentContainerStyle?: ViewStyle;
}) {
  const colors = usePolymindColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function EditorialHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  const colors = usePolymindColors();
  return (
    <View style={[styles.headerWrap, { borderBottomColor: colors.rule }]}>
      {eyebrow ? (
        <Text style={[styles.eyebrow, { color: colors.accent }]}>{eyebrow.toUpperCase()}</Text>
      ) : null}
      <Text style={[styles.editorialTitle, { color: colors.heading }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.text2 }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export function SurfaceCard({
  children,
  style,
  accentBorder = false,
}: {
  children: ReactNode;
  style?: ViewStyle;
  accentBorder?: boolean;
}) {
  const colors = usePolymindColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: accentBorder ? colors.accent : colors.rule,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function GoldPill({ label }: { label: string }) {
  const colors = usePolymindColors();
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: colors.surface2, borderColor: colors.rule },
      ]}
    >
      <Text style={[styles.pillText, { color: colors.accent }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({
  progress,
  color,
}: {
  progress: number;
  color?: string;
}) {
  const colors = usePolymindColors();
  const clamped = Math.max(0, Math.min(100, progress));
  return (
    <View style={[styles.progressTrack, { backgroundColor: colors.surface2 }]}>
      <View
        style={[
          styles.progressFill,
          { width: `${clamped}%`, backgroundColor: color ?? colors.accent },
        ]}
      />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  variant = 'gold',
  disabled = false,
}: {
  label: string;
  onPress: PressableProps['onPress'];
  variant?: 'gold' | 'outline' | 'danger';
  disabled?: boolean;
}) {
  const colors = usePolymindColors();
  const bg =
    variant === 'gold'
      ? colors.accent
      : variant === 'danger'
        ? colors.coralSoft
        : 'transparent';
  const border =
    variant === 'gold'
      ? colors.accent
      : variant === 'danger'
        ? colors.danger
        : colors.rule;
  const textColor =
    variant === 'gold'
      ? colors.accentInk
      : variant === 'danger'
        ? colors.danger
        : colors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: border,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: PolymindTheme.spacing.md,
    paddingBottom: PolymindTheme.spacing.xl,
    gap: PolymindTheme.spacing.md,
  },
  headerWrap: {
    gap: 4,
    paddingBottom: PolymindTheme.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eyebrow: {
    fontSize: PolymindTypography.size.xs,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  editorialTitle: {
    fontFamily: PolymindTypography.fontFamily.serif,
    fontSize: PolymindTypography.size['3xl'],
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: PolymindTypography.size.sm,
    lineHeight: 20,
  },
  card: {
    borderRadius: PolymindTheme.radius.md,
    borderWidth: 1,
    padding: PolymindTheme.spacing.md,
    gap: PolymindTheme.spacing.sm,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: PolymindTheme.radius.sm,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: PolymindTypography.size.xs,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  progressTrack: {
    height: 6,
    borderRadius: PolymindTheme.radius.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: PolymindTheme.radius.xs,
  },
  button: {
    borderRadius: PolymindTheme.radius.md,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: PolymindTypography.size.base,
    fontWeight: '600',
  },
});
