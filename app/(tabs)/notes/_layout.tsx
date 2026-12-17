import { Stack } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { IosHeaderBack } from '@/components/navigation/IosHeaderBack';

export default function NotesStackLayout() {
  const theme = useTheme();

  return (
    <Stack
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.primary,
        headerTitleStyle: { fontFamily: theme.fontFamily.serifBold, fontSize: theme.fontSize.lg, color: theme.colors.text },
        headerTitleAlign: 'center',
        headerShadowVisible: false,
        headerBackTitleVisible: false,
        contentStyle: { backgroundColor: theme.colors.background },
        headerLeft: ({ canGoBack }) => (
          <IosHeaderBack canGoBack={canGoBack} onPress={() => navigation.goBack()} />
        ),
      })}
    >
      <Stack.Screen name="index" options={{ title: 'Notes' }} />
      <Stack.Screen name="[id]" options={{ title: '', presentation: 'modal' }} />
    </Stack>
  );
}
