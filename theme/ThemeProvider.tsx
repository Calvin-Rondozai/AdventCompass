import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { getKv, setKv } from '@/database/kv';
import { darkColors, lightColors, ThemeColors } from './colors';
import { fontFamily, fontSize as baseFontSize, lineHeight as baseLineHeight } from './typography';
import { motion, radius, shadow, spacing } from './spacing';

export type ThemePreference = 'system' | 'light' | 'dark';
export type FontSizePreference = 'small' | 'medium' | 'large';

const THEME_PREFERENCE_KEY = 'theme_preference';
const FONT_SIZE_KEY = 'font_size_preference';
const FONT_SCALE: Record<FontSizePreference, number> = { small: 0.9, medium: 1, large: 1.18 };

function scaleMap<T extends Record<string, number>>(source: T, scale: number): T {
  const next = {} as T;
  for (const key of Object.keys(source) as (keyof T)[]) {
    next[key] = Math.round(source[key] * scale) as T[keyof T];
  }
  return next;
}

type Theme = {
  colors: ThemeColors;
  scheme: 'light' | 'dark';
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  fontSizePreference: FontSizePreference;
  setFontSizePreference: (size: FontSizePreference) => void;
  fontFamily: typeof fontFamily;
  fontSize: typeof baseFontSize;
  lineHeight: typeof baseLineHeight;
  spacing: typeof spacing;
  radius: typeof radius;
  motion: typeof motion;
  shadow: typeof shadow;
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const systemScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [fontSizePreference, setFontSizeState] = useState<FontSizePreference>('medium');

  useEffect(() => {
    getKv(db, THEME_PREFERENCE_KEY)
      .then((value) => {
        if (value === 'light' || value === 'dark' || value === 'system') setPreferenceState(value);
      })
      .catch(() => {});
    getKv(db, FONT_SIZE_KEY)
      .then((value) => {
        if (value === 'small' || value === 'medium' || value === 'large') setFontSizeState(value);
      })
      .catch(() => {});
  }, [db]);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
    setKv(db, THEME_PREFERENCE_KEY, next).catch(() => {});
  };

  const setFontSizePreference = (next: FontSizePreference) => {
    setFontSizeState(next);
    setKv(db, FONT_SIZE_KEY, next).catch(() => {});
  };

  const scheme = preference === 'system' ? systemScheme : preference;
  const scale = FONT_SCALE[fontSizePreference];

  const theme = useMemo<Theme>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      scheme,
      preference,
      setPreference,
      fontSizePreference,
      setFontSizePreference,
      fontFamily,
      fontSize: scaleMap(baseFontSize, scale),
      lineHeight: scaleMap(baseLineHeight, scale),
      spacing,
      radius,
      motion,
      shadow,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scheme, preference, fontSizePreference]
  );

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
