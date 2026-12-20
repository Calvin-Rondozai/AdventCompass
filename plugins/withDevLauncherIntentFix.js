const { withDangerousMod } = require('expo/config-plugins');
const { patchDevLauncherIntent } = require('./patchDevLauncherIntent');

/**
 * SDK 57 expo-dev-launcher NPEs in createAppIntent() when a cold start comes in
 * with intent categories (browser / App Link / Expo Go QR). getCategories() is
 * null until addCategory() is called, so categories.addAll(...) crashes.
 * Fixed upstream in expo-dev-launcher 58; this keeps the 57 native module safe.
 */
function withDevLauncherIntentFix(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      patchDevLauncherIntent(mod.modRequest.projectRoot);
      return mod;
    },
  ]);
}

module.exports = withDevLauncherIntentFix;
