import 'expo-router/entry';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from '@/widgets/widgetTaskHandler';
import { registerBackgroundDownloadTask } from '@/services/backgroundDownloads';

// These headless task registrations only exist on native platforms.
// On web (Expo web export / Electron wrapper) the modules have no such API
// and calling them throws, which kills the whole web bundle.
if (Platform.OS !== 'web') {
  registerWidgetTaskHandler(widgetTaskHandler);
  registerBackgroundDownloadTask();
}
