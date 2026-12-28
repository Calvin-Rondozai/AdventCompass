import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';

import { PLAY_STORE_URL } from '@/constants/legal';
import { getKv, setKv } from '@/database/kv';
import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading } from '@/components/ui/Typography';

const INSTALLED_AT_KEY = 'app_installed_at';
const LAST_PROMPTED_AT_KEY = 'rating_prompt_last_shown_at';
const PLAY_STORE_PACKAGE = 'com.rondozaicalvin.adventcompass';
const PLAY_STORE_MARKET_URL = `market://details?id=${PLAY_STORE_PACKAGE}&hl=en`;

const PROMPT_AFTER_MS = 2 * 60 * 60 * 1000;
const PROMPT_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

const RATING_FACES: Record<number, { emoji: string; label: string }> = {
  1: { emoji: '😠', label: 'Very unhappy' },
  2: { emoji: '😠', label: 'Unhappy' },
  3: { emoji: '😐', label: 'Okay' },
  4: { emoji: '😊', label: 'Happy' },
  5: { emoji: '🤩', label: 'Love it' },
};

async function openPlayStore(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Linking.openURL(PLAY_STORE_MARKET_URL);
      return;
    } catch {
      // Fall back to the web listing if the Play Store app cannot handle the intent.
    }
  }
  await Linking.openURL(PLAY_STORE_URL);
}

type Props = {
  enabled: boolean;
};

// Shows a rating prompt after the app has been installed for two hours, at most once
// every 30 days. Submitting opens AdventCompass's Play Store listing so the user can
// leave the rating there; the app does not attempt to submit a rating silently.
export function RateAppPrompt({ enabled }: Props) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState(0);
  const checking = useRef(false);
  const unmounted = useRef(false);

  const checkPrompt = useCallback(async () => {
    if (!enabled || checking.current || unmounted.current) return;
    checking.current = true;
    try {
      const now = Date.now();
      const installedRaw = await getKv(db, INSTALLED_AT_KEY);
      const installedAt = installedRaw ? Number(installedRaw) : NaN;
      if (!Number.isFinite(installedAt)) {
        await setKv(db, INSTALLED_AT_KEY, String(now));
        return;
      }
      if (now - installedAt < PROMPT_AFTER_MS) return;

      const lastPromptedRaw = await getKv(db, LAST_PROMPTED_AT_KEY);
      const lastPromptedAt = lastPromptedRaw ? Number(lastPromptedRaw) : 0;
      if (Number.isFinite(lastPromptedAt) && lastPromptedAt > 0 && now - lastPromptedAt < PROMPT_COOLDOWN_MS) {
        return;
      }

      await setKv(db, LAST_PROMPTED_AT_KEY, String(now));
      if (!unmounted.current) {
        setRating(0);
        setVisible(true);
      }
    } catch {
      // A storage failure should never interrupt the app; try again next foreground.
    } finally {
      checking.current = false;
    }
  }, [db, enabled]);

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    checkPrompt();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkPrompt();
    });
    return () => sub.remove();
  }, [checkPrompt, enabled]);

  const dismiss = () => {
    setVisible(false);
    setRating(0);
  };

  const submit = () => {
    if (rating === 0) return;
    setVisible(false);
    setRating(0);
    openPlayStore().catch(() => {});
  };

  const face = rating > 0 ? RATING_FACES[rating] : null;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: theme.spacing.lg,
        }}
        onPress={dismiss}
      >
        <Pressable
          onPress={(event) => event.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 360,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.lg,
            alignItems: 'center',
            gap: theme.spacing.sm,
            ...theme.shadow.floating,
          }}
        >
          <View style={{ width: '100%', alignItems: 'flex-end' }}>
            <Pressable onPress={dismiss} hitSlop={12} accessibilityLabel="Close rating prompt">
              <Ionicons name="close" size={22} color={theme.colors.textMuted} />
            </Pressable>
          </View>

          <Text style={{ fontSize: 44, lineHeight: 54 }}>{face?.emoji ?? '⭐'}</Text>
          <Heading style={{ fontSize: theme.fontSize.xl, textAlign: 'center' }}>Rate AdventCompass</Heading>
          <Body style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
            {face ? face.label : 'How are you enjoying the app?'}
          </Body>

          <View style={{ flexDirection: 'row', gap: theme.spacing.xs, marginTop: theme.spacing.xs }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable
                key={star}
                onPress={() => setRating(star)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`}
              >
                <Ionicons
                  name={star <= rating ? 'star' : 'star-outline'}
                  size={36}
                  color={star <= rating ? theme.colors.accent : theme.colors.border}
                />
              </Pressable>
            ))}
          </View>

          <Body style={{ color: theme.colors.textMuted, textAlign: 'center', fontSize: theme.fontSize.sm }}>
            Tap a star, then submit to rate us on the Play Store.
          </Body>

          <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.sm, width: '100%' }}>
            <PressableScale onPress={dismiss} style={{ flex: 1 }} scaleTo={0.97}>
              <View
                style={{
                  paddingVertical: theme.spacing.md,
                  alignItems: 'center',
                  borderRadius: theme.radius.md,
                  backgroundColor: theme.colors.surfaceMuted,
                }}
              >
                <Body style={{ color: theme.colors.text, fontFamily: theme.fontFamily.sansSemiBold }}>Not now</Body>
              </View>
            </PressableScale>
            <PressableScale onPress={submit} style={{ flex: 1 }} scaleTo={0.97} disabled={rating === 0}>
              <View
                style={{
                  paddingVertical: theme.spacing.md,
                  alignItems: 'center',
                  borderRadius: theme.radius.md,
                  backgroundColor: rating === 0 ? theme.colors.surfaceMuted : theme.colors.primary,
                }}
              >
                <Body
                  style={{
                    color: rating === 0 ? theme.colors.textMuted : theme.colors.onPrimary,
                    fontFamily: theme.fontFamily.sansSemiBold,
                  }}
                >
                  Submit
                </Body>
              </View>
            </PressableScale>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
