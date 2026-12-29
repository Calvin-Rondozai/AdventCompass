import React from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading, Label } from '@/components/ui/Typography';
import { CONTACT_EMAIL, LEGAL_LAST_UPDATED } from '@/constants/legal';

export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export function HostedLegalPage({
  url,
  sections,
}: {
  url: string;
  sections: LegalSection[];
}) {
  const theme = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.md,
          paddingBottom: theme.spacing.xxl,
        }}
      >
        <Label style={{ marginBottom: theme.spacing.lg }}>Last updated: {LEGAL_LAST_UPDATED}</Label>
        {sections.map((section) => (
          <View key={section.heading} style={{ marginBottom: theme.spacing.lg }}>
            <Heading style={{ fontSize: theme.fontSize.lg, marginBottom: theme.spacing.sm }}>{section.heading}</Heading>
            {section.paragraphs.map((paragraph) => (
              <Body key={paragraph.slice(0, 48)} style={{ marginBottom: theme.spacing.sm, color: theme.colors.textMuted }}>
                {paragraph}
              </Body>
            ))}
          </View>
        ))}
        <PressableScale onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => {})} scaleTo={0.98}>
          <Body style={{ color: theme.colors.primary, textDecorationLine: 'underline' }}>{CONTACT_EMAIL}</Body>
        </PressableScale>
        <PressableScale onPress={() => Linking.openURL(url).catch(() => {})} scaleTo={0.98}>
          <Body style={{ color: theme.colors.primary, marginTop: theme.spacing.md, textDecorationLine: 'underline' }}>
            Open full page in browser
          </Body>
        </PressableScale>
      </ScrollView>
    </SafeAreaView>
  );
}
