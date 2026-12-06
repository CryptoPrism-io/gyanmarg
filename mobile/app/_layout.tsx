import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { PolymindTypography, getPolymindColors } from '@/constants/Theme';
import {
  clearSync,
  hydrateOnSignIn,
  initializeSync,
  progressStore,
  setupAppStateSync,
  subscribeToAuth,
  useUserStore,
} from '@/services/sync';
import { registerLessonCompletionHandler } from '@/src/services/content';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  const themeMode = useUserStore((s) => s.settings.theme);
  const palette = useUserStore((s) => s.settings.palette);
  const colors = getPolymindColors(themeMode, palette);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  useEffect(() => {
    registerLessonCompletionHandler((payload) => {
      progressStore.getState().completeLesson(payload.lessonId, payload.xpEarned);
    });
    const unsubscribeAuth = subscribeToAuth((user) => {
      if (user) {
        initializeSync(user);
        void hydrateOnSignIn(user).catch((err: unknown) =>
          console.warn('[PolymindSync] Hydration failed:', err)
        );
      } else {
        clearSync();
      }
    });
    const unsubscribeAppState = setupAppStateSync();
    return () => {
      unsubscribeAuth();
      unsubscribeAppState();
    };
  }, []);

  if (!loaded) {
    return null;
  }

  const baseNavTheme = colors.isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseNavTheme,
    colors: {
      ...baseNavTheme.colors,
      background: colors.base,
      card: colors.elevated,
      text: colors.text,
      border: colors.border,
      primary: colors.accent,
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.base }}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <ThemeProvider value={navTheme}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.elevated },
            headerTintColor: colors.text,
            headerTitleStyle: {
              fontFamily: PolymindTypography.fontFamily.serif,
              fontWeight: '700',
            },
            contentStyle: { backgroundColor: colors.base },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Polymind' }} />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
