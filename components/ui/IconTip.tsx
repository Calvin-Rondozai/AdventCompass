import React, { useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from '@/components/ui/PressableScale';

type Props = {
  label: string;
  children: React.ReactNode;
  onPress?: () => void;
  style?: object;
};

export function IconTip({ label, children, onPress, style }: Props) {
  const theme = useTheme();
  const [tip, setTip] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    setTip(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTip(false), 1400);
  };

  return (
    <>
      <PressableScale onPress={onPress} onLongPress={show} style={style}>
        {children}
      </PressableScale>
      {tip ? (
        <Modal transparent visible animationType="fade" onRequestClose={() => setTip(false)}>
          <Pressable style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }} onPress={() => setTip(false)}>
            <View
              style={{
                marginBottom: 88,
                backgroundColor: theme.colors.text,
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: theme.colors.background, fontFamily: theme.fontFamily.sansMedium, fontSize: 13 }}>
                {label}
              </Text>
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}
