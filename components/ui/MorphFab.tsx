import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MotiView } from 'moti';
import { Plus } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { useFabBottom } from '@/hooks/useTabBarVisibility';
import { PressableScale } from '@/components/ui/PressableScale';

const FAB_SIZE = 56;

type Props = {
  onAction: () => void;
  color?: string;
  iconColor?: string;
};

export function MorphFab({ onAction, color, iconColor }: Props) {
  const theme = useTheme();
  const fabBottom = useFabBottom();
  const [morphing, setMorphing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setMorphing(false);
    }, [])
  );

  return (
    <MotiView
      animate={{ scale: morphing ? 16 : 1 }}
      transition={{ type: 'spring', damping: 16, stiffness: 180, mass: 0.7 }}
      onDidAnimate={(_key, finished) => {
        if (finished && morphing) onAction();
      }}
      style={{
        position: 'absolute',
        right: theme.spacing.lg,
        bottom: fabBottom,
        zIndex: 30,
        width: FAB_SIZE,
        height: FAB_SIZE,
        borderRadius: FAB_SIZE / 2,
        backgroundColor: color ?? theme.colors.primary,
        ...theme.shadow.floating,
      }}
    >
      <PressableScale
        onPress={() => setMorphing(true)}
        disabled={morphing}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <MotiView
          animate={{ rotate: morphing ? '45deg' : '0deg', opacity: morphing ? 0 : 1 }}
          transition={{ type: 'timing', duration: theme.motion.fast }}
        >
          <View>
            <Plus size={24} color={iconColor ?? theme.colors.onPrimary} strokeWidth={2.4} />
          </View>
        </MotiView>
      </PressableScale>
    </MotiView>
  );
}
