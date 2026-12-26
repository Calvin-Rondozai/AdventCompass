import { useEffect } from 'react';
import { View } from 'react-native';
import { Tabs, usePathname, useSegments, router } from 'expo-router';
import { BookOpen, Home, MoreHorizontal, Music, Notes } from '@/components/ui/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useIsTablet, useTabletRailInset } from '@/hooks/useBreakpoint';
import { isTabBarShown, useTabBarVisibility } from '@/hooks/useTabBarVisibility';
import { AnimatedTabIcon } from '@/components/navigation/AnimatedTabIcon';
import { FLOATING_TAB_BAR_HEIGHT, FloatingTabBar } from '@/components/navigation/FloatingTabBar';
import { MiniPlayerBar } from '@/components/reader/MiniPlayerBar';

export default function TabsLayout() {
  const theme = useTheme();
  const { visible: scrollVisible, setVisible: setScrollVisible } = useTabBarVisibility();
  const pathname = usePathname();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const tablet = useIsTablet();
  const railInset = useTabletRailInset();
  const visible = isTabBarShown(pathname, scrollVisible, segments as string[], tablet);

  const resetToRoot = (path: string) => ({
    tabPress: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      router.navigate(path as Parameters<typeof router.navigate>[0]);
    },
  });

  useEffect(() => {
    setScrollVisible(true);
  }, [pathname, setScrollVisible]);

  const miniPlayerBottom = tablet || !visible ? insets.bottom : FLOATING_TAB_BAR_HEIGHT + insets.bottom + 6;

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        initialRouteName="index"
        tabBar={(props) => <FloatingTabBar {...props} />}
        sceneContainerStyle={tablet && visible ? { paddingLeft: railInset } : undefined}
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.textFaint,
          tabBarStyle: { position: 'absolute', height: 0, borderTopWidth: 0, backgroundColor: 'transparent', elevation: 0 },
          sceneStyle: tablet && visible ? { paddingLeft: railInset } : undefined,
        }}
      >
      <Tabs.Screen
        name="bible"
        listeners={resetToRoot('/bible')}
        options={{
          title: 'Bible',
          tabBarIcon: ({ focused, color }) => (
            <AnimatedTabIcon Icon={BookOpen} focused={focused} color={color as string} dotColor={theme.colors.primary} haloColor={theme.colors.primarySoft} />
          ),
        }}
      />
      <Tabs.Screen
        name="hymnal"
        listeners={resetToRoot('/hymnal')}
        options={{
          title: 'Hymnal',
          tabBarIcon: ({ focused, color }) => (
            <AnimatedTabIcon Icon={Music} focused={focused} color={color as string} dotColor={theme.colors.primary} haloColor={theme.colors.primarySoft} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        listeners={resetToRoot('/')}
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, color }) => (
            <AnimatedTabIcon Icon={Home} focused={focused} color={color as string} dotColor={theme.colors.primary} haloColor={theme.colors.primarySoft} />
          ),
        }}
      />
      <Tabs.Screen name="bible-scroll" options={{ href: null }} />
      <Tabs.Screen
        name="notes"
        listeners={resetToRoot('/notes')}
        options={{
          title: 'Notes',
          tabBarIcon: ({ focused, color }) => (
            <AnimatedTabIcon Icon={Notes} focused={focused} color={color as string} dotColor={theme.colors.primary} haloColor={theme.colors.primarySoft} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        listeners={resetToRoot('/more')}
        options={{
          title: 'More',
          tabBarIcon: ({ focused, color }) => (
            <AnimatedTabIcon Icon={MoreHorizontal} focused={focused} color={color as string} dotColor={theme.colors.primary} haloColor={theme.colors.primarySoft} />
          ),
        }}
      />
      </Tabs>
      <View
        style={{
          position: 'absolute',
          left: tablet && visible ? railInset : 0,
          right: 0,
          bottom: miniPlayerBottom,
        }}
      >
        <MiniPlayerBar />
      </View>
    </View>
  );
}
