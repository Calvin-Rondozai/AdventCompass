import React, { useLayoutEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { MotiView } from 'moti';
import { Search, X } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from '@/components/ui/PressableScale';

export function useHeaderSearch(placeholder: string) {
  const theme = useTheme();
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', maxWidth: 260 }}>
          {open ? (
            <MotiView
              from={{ width: 48, opacity: 0.5 }}
              animate={{ width: 210, opacity: 1 }}
              transition={{ type: 'timing', duration: 220 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                height: 36,
                marginRight: 4,
                paddingHorizontal: 10,
                borderRadius: 18,
                backgroundColor: theme.colors.background,
              }}
            >
              <Search size={16} color={theme.colors.textFaint} />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder={placeholder}
                placeholderTextColor={theme.colors.textFaint}
                style={{
                  flex: 1,
                  marginLeft: 6,
                  paddingVertical: 0,
                  color: theme.colors.text,
                  fontFamily: theme.fontFamily.sansRegular,
                  fontSize: theme.fontSize.sm,
                }}
              />
            </MotiView>
          ) : null}
          <PressableScale
            onPress={() => {
              if (open) {
                setQuery('');
                setOpen(false);
              } else {
                setOpen(true);
              }
            }}
            style={{ padding: theme.spacing.xs }}
          >
            {open ? (
              <X size={22} color={theme.colors.text} />
            ) : (
              <Search size={22} color={theme.colors.text} />
            )}
          </PressableScale>
        </View>
      ),
    });
  }, [navigation, theme, open, query, placeholder]);

  return query;
}
