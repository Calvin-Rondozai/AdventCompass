import { router } from 'expo-router';

type StackLikeNavigation = {
  getState?: () => { index?: number } | undefined;
  goBack?: () => void;
};

// Back navigation for anything inside the More tab's nested stack. React Navigation's
// own `canGoBack()` returns true whenever a parent navigator can go back (for example
// the Tabs navigator returning to Home), which made hardware/header back on a More
// subpage opened from Home jump to the Dashboard instead of More's home screen. Check
// the More stack's own index instead: pop a previous More screen when one exists,
// otherwise land on the More menu.
export function goBackFromMore(navigation?: StackLikeNavigation): void {
  const state = navigation?.getState?.();
  const index = typeof state?.index === 'number' ? state.index : 0;
  if (index > 0 && navigation?.goBack) {
    navigation.goBack();
    return;
  }
  router.replace('/more');
}
