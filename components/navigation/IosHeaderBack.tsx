import React from 'react';
import { Pressable } from 'react-native';
import { ChevronLeft } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  canGoBack?: boolean;
  onPress?: () => void;
  tintColor?: string;
};

export function IosHeaderBack({ canGoBack, onPress, tintColor }: Props) {
  const theme = useTheme();
  if (!canGoBack) return null;
  return (
    <Pressable onPress={onPress} hitSlop={12} style={{ paddingRight: 6, marginLeft: -6 }}>
      <ChevronLeft size={28} color={tintColor ?? theme.colors.primary} />
    </Pressable>
  );
}
