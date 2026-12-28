import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import type { Verse } from '@/database/bible';

const BG_IMAGE = require('@/assets/img/1.jpg');

const WHITE = '#FFFFFF';
const WHITE_SOFT = 'rgba(255, 255, 255, 0.88)';
const LINK = '#93C5FD';
const SHADOW = 'rgba(0, 0, 0, 0.55)';

type Props = { verse: Verse | null; width?: number; height?: number };

// Picture-backed card matching the Home carousel's Verse of the Day slide. Layout,
// padding and text size all adapt to the current widget bounds (passed in from the
// widget info on add/resize/update), with no filler spacer between the text and the
// reference. Short verses get noticeably larger type; long ones step down just enough
// to fit the available lines before truncating.
export function VerseOfTheDayWidget({ verse, width, height }: Props) {
  const text = verse?.text.trim() || "Open AdventCompass to load today's verse.";
  const reference = verse ? `${verse.book} ${verse.chapter}:${verse.verse}` : '';

  const safeWidth = Math.max(110, Math.round(width || 180));
  const safeHeight = Math.max(70, Math.round(height || 180));
  const compact = safeWidth < 165 || safeHeight < 140;

  const paddingX = compact ? 10 : 13;
  const paddingY = compact ? 8 : 11;
  const kickerSize = compact ? 8 : 9;
  const kickerGap = compact ? 2 : 3;
  const refSize = compact ? 11 : 12;
  const refGap = compact ? 3 : 5;

  const bodyAreaWidth = safeWidth - paddingX * 2;
  const reservedHeight =
    paddingY * 2 +
    (kickerSize + 2) +
    kickerGap +
    (reference ? refSize + 2 + refGap : 0);
  const bodyAreaHeight = Math.max(20, safeHeight - reservedHeight);

  const maxBodySize = Math.max(15, Math.min(21, Math.round(Math.min(safeWidth / 10, safeHeight / 8))));
  const minBodySize = compact ? 11 : 13;
  let bodySize = minBodySize;
  for (let size = maxBodySize; size >= minBodySize; size -= 1) {
    const lineHeight = size + 3;
    const maxLines = Math.floor(bodyAreaHeight / lineHeight);
    if (maxLines < 1) continue;
    const charsPerLine = Math.max(6, Math.floor(bodyAreaWidth / (size * 0.5)));
    if (Math.ceil(text.length / charsPerLine) <= maxLines) {
      bodySize = size;
      break;
    }
  }
  const bodyLineHeight = bodySize + 3;
  const bodyMaxLines = Math.max(1, Math.min(9, Math.floor(bodyAreaHeight / bodyLineHeight)));

  return (
    <OverlapWidget
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: compact ? 16 : 20,
        overflow: 'hidden',
      }}
      clickAction="OPEN_APP"
      accessibilityLabel="Verse of the Day"
    >
      <ImageWidget
        image={BG_IMAGE}
        imageWidth={safeWidth}
        imageHeight={safeHeight}
        resizeMode="cover"
        style={{ width: 'match_parent', height: 'match_parent' }}
      />
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 'match_parent',
          paddingHorizontal: paddingX,
          paddingVertical: paddingY,
          flexDirection: 'column',
          justifyContent: 'flex-end',
          backgroundGradient: {
            from: 'rgba(4, 8, 16, 0.12)',
            to: 'rgba(4, 8, 16, 0.92)',
            orientation: 'TOP_BOTTOM',
          },
        }}
      >
        <TextWidget
          text="VERSE OF THE DAY"
          maxLines={1}
          truncate="END"
          style={{
            width: 'match_parent',
            fontSize: kickerSize,
            letterSpacing: compact ? 0.8 : 1.0,
            fontWeight: 'bold',
            color: WHITE_SOFT,
            marginBottom: kickerGap,
          }}
        />
        <TextWidget
          text={text}
          maxLines={bodyMaxLines}
          truncate="END"
          style={{
            width: 'match_parent',
            fontSize: bodySize,
            lineHeight: bodyLineHeight,
            color: WHITE,
            textShadowColor: SHADOW,
            textShadowRadius: 3,
            textShadowOffset: { width: 0, height: 1 },
          }}
        />
        {reference ? (
          <TextWidget
            text={reference}
            maxLines={1}
            truncate="END"
            style={{
              width: 'match_parent',
              fontSize: refSize,
              fontWeight: 'bold',
              color: LINK,
              marginTop: refGap,
              textShadowColor: SHADOW,
              textShadowRadius: 2,
              textShadowOffset: { width: 0, height: 1 },
            }}
          />
        ) : null}
      </FlexWidget>
    </OverlapWidget>
  );
}
