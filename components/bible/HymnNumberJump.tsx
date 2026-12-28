import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import { Delete, Dialpad, X } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { useFabBottom } from '@/hooks/useTabBarVisibility';
import { getHymn, HymnalLanguage } from '@/database/hymnal';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading } from '@/components/ui/Typography';

const DIAL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
const FAB_SIZE = 56;

export type HymnNumberJumpHandle = { open: () => void; reveal: () => void };

type Props = {
  language: HymnalLanguage;
  replaceNavigation?: boolean;
  hideTrigger?: boolean;
};

export const HymnNumberJump = forwardRef<HymnNumberJumpHandle, Props>(function HymnNumberJump(
  { language, replaceNavigation, hideTrigger },
  ref
) {
  const theme = useTheme();
  const fabBottom = useFabBottom();
  const { width: screenWidth } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  const [numberInput, setNumberInput] = useState('');
  const [error, setError] = useState(false);
  const [idleFaded, setIdleFaded] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearIdleTimer = useCallback(() => {
    if (idleTimer.current) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
  }, []);

  const scheduleIdleFade = useCallback(() => {
    clearIdleTimer();
    if (!replaceNavigation) return;
    idleTimer.current = setTimeout(() => setIdleFaded(true), 10_000);
  }, [clearIdleTimer, replaceNavigation]);

  useEffect(() => {
    clearIdleTimer();
    if (!replaceNavigation || visible) {
      setIdleFaded(false);
      return;
    }
    scheduleIdleFade();
    return clearIdleTimer;
  }, [replaceNavigation, visible, clearIdleTimer, scheduleIdleFade]);

  const close = () => {
    setVisible(false);
    setNumberInput('');
    setError(false);
  };

  // Touch/scroll interaction calls this to bring the faded trigger back to full
  // opacity and restart its idle timer.
  const reveal = useCallback(() => {
    if (!replaceNavigation) return;
    setIdleFaded(false);
    if (!visible) scheduleIdleFade();
  }, [replaceNavigation, visible, scheduleIdleFade]);

  useImperativeHandle(ref, () => ({ open: () => setVisible(true), reveal }), [reveal]);

  const handleJump = (num: number) => {
    const target = getHymn(language, num);
    if (!target) {
      setError(true);
      return;
    }
    close();
    const dest = { pathname: '/hymnal/[language]/[number]' as const, params: { language, number: String(num) } };
    if (replaceNavigation) router.replace(dest);
    else router.push(dest);
  };

  const pressKey = (key: string) => {
    setError(false);
    if (key === 'del') {
      setNumberInput((prev) => prev.slice(0, -1));
    } else if (numberInput.length < 3) {
      setNumberInput((prev) => prev + key);
    }
  };

  const openWidth = screenWidth - theme.spacing.lg * 2;
  const openHeight = 420;

  if (hideTrigger && !visible) return null;

  return (
    <>
      <MotiView
        pointerEvents={visible ? 'auto' : 'none'}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ type: 'timing', duration: theme.motion.base }}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 40 }}
      >
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={close} />
      </MotiView>

      <MotiView
        animate={{
          width: visible ? openWidth : FAB_SIZE,
          height: visible ? openHeight : FAB_SIZE,
          borderRadius: visible ? theme.radius.xl : FAB_SIZE / 2,
          opacity: visible || !idleFaded ? 1 : 0.32,
        }}
        transition={{ type: 'spring', ...theme.motion.springSnappy }}
        style={{
          position: 'absolute',
          right: theme.spacing.lg,
          bottom: fabBottom,
          zIndex: 50,
          overflow: 'hidden',
          backgroundColor: visible ? theme.colors.background : theme.colors.accent,
          ...theme.shadow.floating,
        }}
      >
        {!visible ? (
          <MotiView
            animate={{ opacity: idleFaded ? 0.32 : 1 }}
            transition={{ type: 'timing', duration: 400 }}
            style={{ width: FAB_SIZE, height: FAB_SIZE }}
          >
            <PressableScale
              onPress={() => {
                setIdleFaded(false);
                setVisible(true);
              }}
              style={{ width: FAB_SIZE, height: FAB_SIZE, alignItems: 'center', justifyContent: 'center' }}
            >
              <Dialpad size={24} color={theme.colors.onAccent} strokeWidth={2.2} />
            </PressableScale>
          </MotiView>
        ) : (
          <View style={{ flex: 1, padding: theme.spacing.md, gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Heading style={{ fontSize: theme.fontSize.md }}>Go to hymn number</Heading>
              <PressableScale onPress={close} style={{ padding: 4 }}>
                <X size={20} color={theme.colors.textMuted} />
              </PressableScale>
            </View>

            <View
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.md,
                borderWidth: 1,
                borderColor: error ? theme.colors.danger : theme.colors.border,
                paddingVertical: theme.spacing.sm + 4,
              }}
            >
              <Heading style={{ fontSize: theme.fontSize.xl }}>{numberInput || '·'}</Heading>
            </View>
            {error && (
              <Body style={{ color: theme.colors.danger, fontSize: theme.fontSize.sm }}>
                No hymn {numberInput} in this hymnal.
              </Body>
            )}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {DIAL_KEYS.map((key, i) => (
                <View key={i} style={{ width: '33.33%', padding: 4 }}>
                  {key === '' ? (
                    <View style={{ height: 44 }} />
                  ) : (
                    <PressableScale onPress={() => pressKey(key)} scaleTo={0.92}>
                      <View
                        style={{
                          height: 44,
                          borderRadius: theme.radius.md,
                          backgroundColor: theme.colors.surfaceMuted,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {key === 'del' ? (
                          <Delete size={18} color={theme.colors.textMuted} strokeWidth={1.75} />
                        ) : (
                          <Heading style={{ fontSize: theme.fontSize.lg }}>{key}</Heading>
                        )}
                      </View>
                    </PressableScale>
                  )}
                </View>
              ))}
            </View>

            <PressableScale onPress={() => numberInput && handleJump(Number(numberInput))} scaleTo={0.98}>
              <View
                style={{
                  backgroundColor: theme.colors.accent,
                  borderRadius: theme.radius.md,
                  padding: theme.spacing.sm + 2,
                  alignItems: 'center',
                }}
              >
                <Body style={{ color: theme.colors.onAccent, fontFamily: theme.fontFamily.sansSemiBold }}>Go</Body>
              </View>
            </PressableScale>
          </View>
        )}
      </MotiView>
    </>
  );
});
