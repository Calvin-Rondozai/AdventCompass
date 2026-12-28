import React, { useState } from 'react';
import { TextInput, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Body } from '@/components/ui/Typography';

const LINE_HEIGHT = 28;
const MIN_LINES = 3;

// The "write your thoughts" card: question on top, a 3-line ruled area that grows
// with the answer but stays clipped inside the card.
export function DiscussionQuestionCard({
  question,
  answer,
  onChangeAnswer,
}: {
  question: React.ReactNode;
  answer: string;
  onChangeAnswer: (text: string) => void;
}) {
  const theme = useTheme();
  const [height, setHeight] = useState(MIN_LINES * LINE_HEIGHT);
  const inputHeight = Math.max(MIN_LINES * LINE_HEIGHT, height);
  const lineCount = Math.max(MIN_LINES, Math.ceil(inputHeight / LINE_HEIGHT));

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: theme.radius.lg,
        padding: theme.spacing.md,
        marginBottom: theme.spacing.md,
        overflow: 'hidden',
      }}
    >
      <Body
        style={{
          fontFamily: theme.fontFamily.sansSemiBold,
          fontSize: theme.fontSize.base,
          lineHeight: theme.lineHeight.base,
          color: theme.colors.text,
          textAlign: 'justify',
        }}
      >
        {question}
      </Body>
      <View
        style={{
          marginTop: theme.spacing.sm,
          height: inputHeight,
          overflow: 'hidden',
        }}
      >
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          {Array.from({ length: lineCount }, (_, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: (i + 1) * LINE_HEIGHT - 1,
                height: 1,
                backgroundColor: theme.colors.border,
              }}
            />
          ))}
        </View>
        <TextInput
          value={answer}
          onChangeText={onChangeAnswer}
          onContentSizeChange={(e) => setHeight(e.nativeEvent.contentSize.height)}
          placeholder="Write your thoughts…"
          placeholderTextColor={theme.colors.textFaint}
          multiline
          scrollEnabled={false}
          textAlignVertical="top"
          style={{
            height: inputHeight,
            padding: 0,
            margin: 0,
            fontFamily: theme.fontFamily.sansRegular,
            fontSize: theme.fontSize.base,
            lineHeight: LINE_HEIGHT,
            color: theme.colors.text,
            textAlign: 'justify',
          }}
        />
      </View>
    </View>
  );
}
