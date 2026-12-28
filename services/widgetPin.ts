import { Platform } from 'react-native';

export type HomeWidgetName = 'WaterTank' | 'WeeklyProgress' | 'VerseOfTheDay' | 'SabbathSchool';

// react-native-android-widget is Android-only; require it lazily so iOS/web bundles never
// pull in the native module (same guard used by services/widgetSync.ts).
export async function pinHomeWidget(widgetName: HomeWidgetName): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    const { requestPinWidget } = require('react-native-android-widget');
    return await requestPinWidget({ widgetName });
  } catch {
    return false;
  }
}
