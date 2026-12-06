import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Book, BookOpen, Flame, Moon, Search, Settings, Sun, User } from 'lucide-react-native';

import { PolymindTypography, getPolymindColors } from '@/constants/Theme';
import { useProgressStore, useUserStore } from '@/services/sync';

function HeaderActions() {
  const themeMode = useUserStore((s) => s.settings.theme);
  const palette = useUserStore((s) => s.settings.palette);
  const updateSettings = useUserStore((s) => s.updateSettings);
  const colors = getPolymindColors(themeMode, palette);

  const toggle = () => {
    if (colors.isDark) {
      updateSettings({ theme: 'light', palette: 'sepia' });
    } else {
      updateSettings({ theme: 'dark', palette: 'night' });
    }
  };

  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={toggle}
        accessibilityLabel={`Switch to ${colors.isDark ? 'light' : 'dark'} theme`}
        style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
      >
        {colors.isDark ? (
          <Sun color={colors.text} size={19} strokeWidth={1.6} />
        ) : (
          <Moon color={colors.text} size={19} strokeWidth={1.6} />
        )}
      </Pressable>
      <Pressable
        onPress={() => router.push('/settings' as never)}
        accessibilityLabel="Settings"
        style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
      >
        <Settings color={colors.text} size={19} strokeWidth={1.6} />
      </Pressable>
    </View>
  );
}

function YouTabIcon({ color, size }: { color: string; size: number }) {
  const streak = useProgressStore((s) => s.userProgress.currentStreak);
  const colors = getPolymindColors(
    useUserStore((s) => s.settings.theme),
    useUserStore((s) => s.settings.palette)
  );

  return (
    <View style={styles.youIconWrap}>
      <User color={color} size={size} strokeWidth={1.6} />
      {streak > 0 ? (
        <View style={styles.streakBadge}>
          <Flame color={colors.accent} size={10} />
          <Text style={[styles.streakNum, { color: colors.accent }]}>{streak}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function TabLayout() {
  const themeMode = useUserStore((s) => s.settings.theme);
  const palette = useUserStore((s) => s.settings.palette);
  const colors = getPolymindColors(themeMode, palette);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.text2,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.rule,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        headerStyle: {
          backgroundColor: colors.bg,
          borderBottomColor: colors.rule,
          borderBottomWidth: 1,
        },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontFamily: PolymindTypography.fontFamily.serif,
          fontSize: 21,
          fontWeight: '600',
        },
        headerRight: () => <HeaderActions />,
      }}
    >
      {/* 4 Folio Bottom Tabs: Library, Continue, Search, You */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Polymind',
          tabBarLabel: 'Library',
          tabBarIcon: ({ color, size }) => <Book color={color} size={size} strokeWidth={1.6} />,
        }}
      />
      <Tabs.Screen
        name="continue"
        options={{
          title: 'Polymind',
          tabBarLabel: 'Continue',
          tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size} strokeWidth={1.6} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Polymind',
          tabBarLabel: 'Search',
          tabBarIcon: ({ color, size }) => <Search color={color} size={size} strokeWidth={1.6} />,
        }}
      />
      <Tabs.Screen
        name="you"
        options={{
          title: 'Polymind',
          tabBarLabel: 'You',
          tabBarIcon: ({ color, size }) => <YouTabIcon color={String(color)} size={size} />,
        }}
      />

      {/* Legacy routes kept hidden from tab bar so deep links never break */}
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="review" options={{ href: null }} />
      <Tabs.Screen name="challenges" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 8,
    gap: 2,
  },
  iconBtn: {
    padding: 8,
  },
  youIconWrap: {
    position: 'relative',
  },
  streakBadge: {
    position: 'absolute',
    right: -14,
    top: -4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakNum: {
    fontSize: 10,
    fontWeight: '700',
  },
});
