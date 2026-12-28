import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from '@/widgets/widgetTaskHandler';
import { registerBackgroundDownloadTask } from '@/services/backgroundDownloads';

registerWidgetTaskHandler(widgetTaskHandler);
registerBackgroundDownloadTask();
