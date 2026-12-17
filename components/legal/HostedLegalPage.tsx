import React, { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { useTheme } from '@/theme/ThemeProvider';
import { PageLoader } from '@/components/ui/PageLoader';

export function HostedLegalPage({ url }: { url: string }) {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <View style={{ flex: 1 }}>
        <WebView
          source={{ uri: url }}
          onLoadEnd={() => setLoading(false)}
          startInLoadingState={false}
          style={{ flex: 1, backgroundColor: theme.colors.background }}
        />
        {loading ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
            <PageLoader />
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
