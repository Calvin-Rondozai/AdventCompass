import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import type { TodaysLesson } from '@/database/sabbathSchool';

const BG_IMAGE = require('@/assets/img/3.jpg');

const WHITE = '#FFFFFF';
const WHITE_SOFT = 'rgba(255, 255, 255, 0.88)';
const LINK = '#93C5FD';
const SHADOW = 'rgba(0, 0, 0, 0.55)';

type Props = { lesson: TodaysLesson | null; width?: number; height?: number };

// Picture-backed card matching the Home carousel's Sabbath School slide. Adapts to
// whatever bounds the launcher reports: at one row tall it drops the kicker/subtitle
// and keeps just the lesson title, and it scales the title and padding up as the
// widget grows so there is no stretched empty space inside the card.
export function SabbathSchoolWidget({ lesson, width, height }: Props) {
  const safeWidth = Math.max(110, Math.round(width || 180));
  const safeHeight = Math.max(40, Math.round(height || 110));
  const compact = safeWidth < 155 || safeHeight < 86;
  const oneRow = safeHeight < 76;

  const kicker = lesson ? `SABBATH SCHOOL \u00B7 LESSON ${lesson.week}` : 'SABBATH SCHOOL';
  const title = lesson?.lessonTitle ?? 'Sabbath School';
  const subtitle = lesson
    ? lesson.dayTitle || "Tap to open this week's lesson."
    : 'Open AdventCompass to download this quarter.';

  const paddingX = compact ? 10 : 13;
  const paddingY = compact ? 7 : 10;
  const kickerSize = compact ? 8 : 9;
  const kickerGap = compact ? 2 : 3;
  const subtitleSize = compact ? 10 : 12;
  const subtitleLine = subtitleSize + 3;
  const subtitleGap = compact ? 2 : 4;

  const innerWidth = safeWidth - paddingX * 2;
  const innerHeight = safeHeight - paddingY * 2;

  if (oneRow) {
    const titleSize = Math.max(
      12,
      Math.min(18, Math.round(innerHeight * 0.56))
    );
    const titleLines = Math.max(1, Math.min(2, Math.floor(innerHeight / (titleSize + 3))));
    return (
      <OverlapWidget
        style={{
          width: 'match_parent',
          height: 'match_parent',
          borderRadius: 16,
          overflow: 'hidden',
        }}
        clickAction="OPEN_APP"
        accessibilityLabel="Sabbath School"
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
            text={title}
            maxLines={titleLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontSize: titleSize,
              lineHeight: titleSize + 3,
              fontWeight: 'bold',
              color: WHITE,
              textShadowColor: SHADOW,
              textShadowRadius: 3,
              textShadowOffset: { width: 0, height: 1 },
            }}
          />
        </FlexWidget>
      </OverlapWidget>
    );
  }

  const showSubtitle = safeHeight >= 92;
  const reservedHeight =
    paddingY * 2 +
    (kickerSize + 2) +
    kickerGap +
    (showSubtitle ? subtitleSize + 3 + subtitleGap : 0);
  const titleAreaHeight = Math.max(16, safeHeight - reservedHeight);

  let titleSize = compact ? 15 : 19;
  for (let size = compact ? 17 : 23; size >= (compact ? 13 : 15); size -= 1) {
    const maxLines = Math.max(1, Math.min(2, Math.floor(titleAreaHeight / (size + 4))));
    const charsPerLine = Math.max(8, Math.floor(innerWidth / (size * 0.52)));
    const linesNeeded = Math.ceil(title.length / charsPerLine);
    if (linesNeeded <= maxLines) {
      titleSize = size;
      break;
    }
    titleSize = size;
  }
  const titleLineHeight = titleSize + 4;
  const titleMaxLines = Math.max(
    1,
    Math.min(2, Math.floor(titleAreaHeight / titleLineHeight))
  );
  const subtitleMaxLines = showSubtitle
    ? Math.max(
        1,
        Math.min(
          2,
          Math.floor(
            (innerHeight - (kickerSize + 2) - kickerGap - titleMaxLines * titleLineHeight - subtitleGap) /
              subtitleLine
          )
        )
      )
    : 0;

  return (
    <OverlapWidget
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: compact ? 16 : 20,
        overflow: 'hidden',
      }}
      clickAction="OPEN_APP"
      accessibilityLabel="Sabbath School"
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
          text={kicker}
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
          text={title}
          maxLines={titleMaxLines}
          truncate="END"
          style={{
            width: 'match_parent',
            fontSize: titleSize,
            lineHeight: titleLineHeight,
            fontWeight: 'bold',
            color: WHITE,
            textShadowColor: SHADOW,
            textShadowRadius: 3,
            textShadowOffset: { width: 0, height: 1 },
          }}
        />
        {showSubtitle ? (
          <TextWidget
            text={subtitle}
            maxLines={subtitleMaxLines}
            truncate="END"
            style={{
              width: 'match_parent',
              fontSize: subtitleSize,
              lineHeight: subtitleLine,
              color: LINK,
              marginTop: subtitleGap,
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
