
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Treat .datjson Bible and EGW files as separate assets.
config.resolver.assetExts.push('datjson');

// Preserve Expo's default exclusions and add custom exclusions
// as individual patterns in one flat array.
const existingBlockList = config.resolver.blockList;

config.resolver.blockList = [
  ...(Array.isArray(existingBlockList)
    ? existingBlockList.flat(Infinity)
    : existingBlockList
      ? [existingBlockList]
      : []),

  /bibleFull\.(KJV|ASV)\.datjson$/,
  /[\\/]egw[A-Za-z0-9]+\.datjson$/,
  /[\\/]hymnAudio[\\/]/,
  /[\\/]hymnSheetMusic[\\/]/,
];

module.exports = config;
