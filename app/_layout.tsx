import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, LogBox } from 'react-native';
import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavDefaultTheme,
  router,
  Stack,
  ThemeProvider as NavigationThemeProvider,
  usePathname,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getKv } from '@/database/kv';
import { withTimeout } from '@/utils/withTimeout';
import { useTheme } from '@/theme/ThemeProvider';

// moti re-exports a SafeAreaView from its own bundle that internally imports the
// deprecated React Native one — the warning fires just from moti being loaded, not
// from any SafeAreaView we render (every screen already uses
// react-native-safe-area-context). Nothing to fix on our end; silence the noise.
LogBox.ignoreLogs(['SafeAreaView has been deprecated']);
import { useFonts, Lora_400Regular, Lora_400Regular_Italic, Lora_500Medium, Lora_600SemiBold, Lora_700Bold } from '@expo-google-fonts/lora';
import {
  Raleway_300Light,
  Raleway_400Regular,
  Raleway_500Medium,
  Raleway_600SemiBold,
  Raleway_700Bold,
} from '@expo-google-fonts/raleway';
import {
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_600SemiBold,
  Roboto_700Bold,
  Roboto_400Regular_Italic,
} from '@expo-google-fonts/roboto';
import {
  Arimo_400Regular,
  Arimo_500Medium,
  Arimo_600SemiBold,
  Arimo_700Bold,
  Arimo_400Regular_Italic,
} from '@expo-google-fonts/arimo';
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_400Regular_Italic,
} from '@expo-google-fonts/poppins';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { useUsageTracker } from '@/hooks/useUsageTracker';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/database/migrate';
import { TabBarVisibilityProvider } from '@/hooks/useTabBarVisibility';
import { AudioPlayerProvider } from '@/contexts/AudioPlayerProvider';
import { startAssetDownloads } from '@/services/assetDownloads';
import { ensureBundledBibles } from '@/database/loadFullBible';
import { syncAutoSabbathSchool } from '@/services/backgroundDownloads';
import { refreshHomeWidgets } from '@/services/widgetSync';
import {
  ensureNotificationSetup,
  refreshDailyVerseNotifications,
  refreshSabbathSchoolReminder,
  scheduleSpecialDayNotifications,
  syncReminderNotifications,
} from '@/services/notifications';
import { AppAlertHost } from '@/components/ui/AppAlert';
import { AppSplash } from '@/components/ui/AppSplash';
import { RateAppPrompt } from '@/components/ui/RateAppPrompt';
// Registers the foreground notification handler on every launch — reminders are
// scheduled with the OS and survive restarts, but this in-memory handler config
// (how a notification behaves while the app is open) must be set up each session.
import '@/services/notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});

// The provider opens its own connection instead of reusing expo-sqlite's path-cached one.
// The path cache returns multiple JS wrappers over the SAME native binding, and releasing
// any one of those wrappers closes the binding for all of them (see
// database/headlessDb.ts). Keeping the UI connection separate from the headless one also
// gives WAL/busy_timeout a second connection to coordinate with instead of one being torn
// down by a stale wrapper's GC.
const DB_OPTIONS = { useNewConnection: true };

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Lora_400Regular,
    Lora_400Regular_Italic,
    Lora_500Medium,
    Lora_600SemiBold,
    Lora_700Bold,
    Raleway_300Light,
    Raleway_400Regular,
    Raleway_500Medium,
    Raleway_600SemiBold,
    Raleway_700Bold,
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_600SemiBold,
    Roboto_700Bold,
    Roboto_400Regular_Italic,
    Arimo_400Regular,
    Arimo_500Medium,
    Arimo_600SemiBold,
    Arimo_700Bold,
    Arimo_400Regular_Italic,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_400Regular_Italic,
  });
  const [dbReady, setDbReady] = useState(false);
  const [jsSplashDone, setJsSplashDone] = useState(false);
  // A DB init failure or a font-load failure means the provider tree never
  // mounts, so the JS splash would be stuck forever without this.
  const [dbInitFailed, setDbInitFailed] = useState(false);

  useEffect(() => {
    if (dbInitFailed || fontsError) setJsSplashDone(true);
  }, [dbInitFailed, fontsError]);

  const handleDatabaseInitError = useCallback((error: Error) => {
    console.error('Database init failed', error);
    setDbInitFailed(true);
  }, []);

  const appReady = fontsLoaded && dbReady;
  const nativeSplashHidden = useRef(false);

  // Hide the native OS splash as soon as the JS splash has drawn its first frame.
  // The JS splash carries the exact same centered icon, so the hand-off is invisible
  // and the native splash is only up for the time the OS needs to boot JS.
  const handOffFromNativeSplash = useCallback(() => {
    if (nativeSplashHidden.current) return Promise.resolve();
    nativeSplashHidden.current = true;
    return SplashScreen.hideAsync().catch(() => {});
  }, []);
  const handleJsSplashHidden = useCallback(() => setJsSplashDone(true), []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {fontsLoaded && (
          <SQLiteProvider
            databaseName={DATABASE_NAME}
            options={DB_OPTIONS}
            onInit={migrateDbIfNeeded}
            onError={handleDatabaseInitError}
          >
            <ThemeProvider>
              <AudioPlayerProvider>
                <TabBarVisibilityProvider>
                  <RootReady onReady={() => setDbReady(true)} splashDone={jsSplashDone} />
                </TabBarVisibilityProvider>
              </AudioPlayerProvider>
            </ThemeProvider>
          </SQLiteProvider>
        )}
        {!jsSplashDone && (
          <AppSplash ready={appReady} onReady={handOffFromNativeSplash} onHidden={handleJsSplashHidden} />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootReady({ onReady, splashDone }: { onReady: () => void; splashDone: boolean }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  useUsageTracker('app');
  const pathname = usePathname();
  const lastAttempt = useRef(0);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean | null>(null);
  // Once the initial cold-start landing is confirmed, this effect must stop acting —
  // without this flag it kept re-firing on every pathname change for the rest of the
  // session (needsOnboarding is only ever fetched once, on mount), which meant finishing
  // onboarding and navigating to (tabs) got immediately overridden right back to
  // /onboarding. Its only job is fixing the cold-start route; after that, normal
  // navigation (like onboarding's own "Get Started" -> router.replace('/(tabs)')) must
  // be left alone.
  const settledRef = useRef(false);

  // expo-router's own NavigationContainer always defaults to a hardcoded light
  // theme (see expo-router/build/react-navigation/native/theming/DefaultTheme),
  // which react-native-screens paints natively behind every push transition —
  // that's the light flash seen when navigating in dark mode. Bridging our own
  // theme into React Navigation's ThemeProvider fixes it at the native layer.
  const navTheme = useMemo(() => {
    const base = theme.scheme === 'dark' ? NavDarkTheme : NavDefaultTheme;
    return {
      ...base,
      dark: theme.scheme === 'dark',
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        notification: theme.colors.danger,
      },
    };
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let value: string | null = null;
      let lastError: unknown = null;
      // Retry once and bound each attempt with a timeout: a transient busy/lock should
      // not bounce an onboarded user back to onboarding, and a stuck call must never
      // hold the splash screen forever. Defaulting to onboarding after both attempts is
      // the safe failure direction (onboarding can still be skipped/completed).
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          value = await withTimeout(getKv(db, 'onboarding_complete'), 4000, 'Onboarding state read timed out');
          lastError = null;
          break;
        } catch (error) {
          lastError = error;
          if (attempt < 1) await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
      if (cancelled) return;
      if (lastError) {
        console.error('Failed to read onboarding_complete', lastError);
        setNeedsOnboarding(true);
      } else {
        setNeedsOnboarding(value !== '1');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  // expo-router's own initial-route resolution isn't reliable enough to trust here —
  // verified live on a genuinely fresh install (no onboarding_complete flag in the
  // database at all) that it opened straight to (tabs) regardless of what Stack's
  // initialRouteName said. Forcing the right route explicitly, and only calling
  // onReady() (which hides the native splash in the parent) once the pathname actually
  // confirms we've landed on it, means the splash stays up through however many
  // renders the correction takes — the user never sees whatever expo-router shows
  // internally in between, regardless of why it picked that in the first place.
  useEffect(() => {
    if (needsOnboarding === null || settledRef.current) return;
    const target = needsOnboarding ? '/onboarding' : '/';
    if (pathname === target) {
      settledRef.current = true;
      onReady();
    } else {
      router.replace(target);
    }
  }, [needsOnboarding, pathname, onReady]);

  // Catch every point the app runs in the foreground: cold launch and every return to
  // the foreground. Android WorkManager runs the same sync from the headless background
  // task while the app is backgrounded or closed; this foreground hook keeps it prompt
  // and refreshes the reminder right after a sync. A quarter rarely changes, so this is
  // cheap once the current quarter is already downloaded.
  useEffect(() => {
    let syncing = false;
    const trySync = () => {
      const now = Date.now();
      // The 60s window only guards against rapid foreground flapping — it does nothing
      // if a single sync (up to 2 languages x 2 quarters, each fetched day-by-day) is
      // still genuinely in flight past that window on a slow connection, which would
      // otherwise let a second overlapping sync start writing the same quarters at once.
      if (syncing || now - lastAttempt.current < 60_000) return;
      lastAttempt.current = now;
      syncing = true;
      syncAutoSabbathSchool(db)
        .then(() => refreshSabbathSchoolReminder(db))
        .catch(() => {})
        .finally(() => {
          syncing = false;
        });
    };
    trySync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshHomeWidgets();
        startAssetDownloads(db);
        trySync();
      }
    });
    return () => sub.remove();
  }, [db]);

  // Idempotent per calendar year (see scheduleSpecialDayNotifications) — safe to run on
  // every cold launch. Requests notification permission if it hasn't been granted yet,
  // same as the reminders feature already does from its own screens.
  useEffect(() => {
    ensureNotificationSetup(db)
      .then(() => {
        scheduleSpecialDayNotifications(db).catch(() => {});
        refreshDailyVerseNotifications(db).catch(() => {});
        syncReminderNotifications(db).catch(() => {});
      })
      .catch(() => {});
  }, [db]);

  // Roll the daily-verse window forward whenever the app returns to the foreground, and
  // catch up immediately if notification permission was switched on in device settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshDailyVerseNotifications(db).catch(() => {});
        syncReminderNotifications(db).catch(() => {});
      }
    });
    return () => sub.remove();
  }, [db]);

  useEffect(() => {
    ensureBundledBibles(db).catch(() => {});
    startAssetDownloads(db);
    refreshHomeWidgets();
  }, [db]);

  return (
    <>
      {/* Icon color must invert with the theme — dark icons render invisible on this app's
          dark surfaces/headers, which is why the status bar (clock/battery/signal) was
          disappearing. "auto" doesn't work here since it means "invert display's own color",
          not "match app theme". */}
      <StatusBar
        style={theme.scheme === 'dark' ? 'light' : 'dark'}
        backgroundColor={theme.colors.surface}
        translucent={false}
      />
      <NavigationThemeProvider value={navTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="+not-found" />
        </Stack>
      </NavigationThemeProvider>
      <AppAlertHost />
      <RateAppPrompt enabled={splashDone && needsOnboarding === false} />
    </>
  );
}
