import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { useAssetDownloads } from '@/hooks/useAssetDownloads';
import { Download } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Body, Label } from '@/components/ui/Typography';

// Visible whenever an asset transfer is in flight so slow downloads never look stuck.
// Shows the current item's percentage plus how many automatic background items remain.
export function AssetDownloadBanner() {
  const theme = useTheme();
  const assets = useAssetDownloads();
  const { current, progress, progressFor, queuedCount } = assets;

  if (!current) return null;

  const percent =
    progress && progress.totalBytes > 0
      ? Math.min(100, Math.max(0, Math.round((progress.bytesWritten / progress.totalBytes) * 100)))
      : progressFor(current.id);

  return (
    <View
      style={{
        backgroundColor: theme.colors.primarySoft,
        borderRadius: theme.radius.lg,
        padding: theme.spacing.sm + 2,
        gap: theme.spacing.xs,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <Download size={18} color={theme.colors.primary} strokeWidth={2} />
        <View style={{ flex: 1 }}>
          <Body numberOfLines={1} style={{ fontFamily: theme.fontFamily.sansSemiBold, fontSize: theme.fontSize.sm }}>
            {current.label}
          </Body>
          {current.background ? (
            <Label style={{ marginTop: 1 }}>
              Background download{queuedCount > 1 ? ` · ${queuedCount - 1} waiting` : ''}
            </Label>
          ) : null}
        </View>
        <Body
          style={{
            color: theme.colors.primary,
            fontFamily: theme.fontFamily.sansSemiBold,
            fontSize: theme.fontSize.sm,
            minWidth: 38,
            textAlign: 'right',
          }}
        >
          {percent === null ? 'Starting…' : `${percent}%`}
        </Body>
      </View>
      <ProgressBar
        progress={percent === null ? 0 : percent / 100}
        color={theme.colors.primary}
        trackColor={theme.colors.border}
        height={5}
      />
    </View>
  );
}
