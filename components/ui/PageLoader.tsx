import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MotiView } from 'moti';
import { useTheme } from '@/theme/ThemeProvider';

function Bone({ width, height, style }: { width: number | `${number}%`; height: number; style?: object }) {
  const theme = useTheme();
  return (
    <MotiView
      from={{ opacity: 0.35 }}
      animate={{ opacity: 0.75 }}
      transition={{ type: 'timing', duration: 850, loop: true }}
      style={{
        width,
        height,
        borderRadius: 10,
        backgroundColor: theme.colors.surfaceMuted,
        ...style,
      }}
    />
  );
}

export function PageLoader() {
  const theme = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top', 'bottom']}>
    <View style={{ flex: 1, padding: theme.spacing.lg }}>
      <Bone width="55%" height={22} />
      <Bone width="92%" height={14} style={{ marginTop: 22 }} />
      <Bone width="88%" height={14} style={{ marginTop: 10 }} />
      <Bone width="94%" height={14} style={{ marginTop: 10 }} />
      <Bone width="70%" height={14} style={{ marginTop: 10 }} />
      <Bone width="90%" height={14} style={{ marginTop: 28 }} />
      <Bone width="84%" height={14} style={{ marginTop: 10 }} />
      <Bone width="96%" height={14} style={{ marginTop: 10 }} />
      <Bone width="60%" height={14} style={{ marginTop: 10 }} />
    </View>
    </SafeAreaView>
  );
}
