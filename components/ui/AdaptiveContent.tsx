import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

import { CONTENT_MAX_WIDTH, useIsTablet } from '@/hooks/useBreakpoint';

export function AdaptiveContent({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const tablet = useIsTablet();
  return (
    <View
      style={[
        {
          width: '100%',
          maxWidth: tablet ? CONTENT_MAX_WIDTH : undefined,
          alignSelf: 'center',
          flexGrow: 1,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
