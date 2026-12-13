const { withAppBuildGradle } = require('expo/config-plugins');

const KEYSTORE_LOAD = `def adventKeystore = new Properties()
def adventKeystoreFile = rootProject.file("../keystore.properties")
if (adventKeystoreFile.exists()) {
    adventKeystoreFile.withInputStream { adventKeystore.load(it) }
}

android {`;

/**
 * Wires the Play Store upload keystore into the generated android/app/build.gradle.
 * Secrets live in project-root keystore.properties (gitignored).
 */
function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    let src = mod.modResults.contents;
    if (src.includes('adventKeystoreFile')) {
      return mod;
    }

    src = src.replace('\nandroid {', `\n${KEYSTORE_LOAD}`);

    src = src.replace(
      `storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`,
      `storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            def storePath = adventKeystore['storeFile'] ?: findProperty('MYAPP_UPLOAD_STORE_FILE')
            if (storePath) {
                storeFile = file(storePath)
                storePassword = adventKeystore['storePassword'] ?: findProperty('MYAPP_UPLOAD_STORE_PASSWORD')
                keyAlias = adventKeystore['keyAlias'] ?: findProperty('MYAPP_UPLOAD_KEY_ALIAS') ?: 'upload'
                keyPassword = adventKeystore['keyPassword'] ?: findProperty('MYAPP_UPLOAD_KEY_PASSWORD')
            }
        }
    }`
    );

    src = src.replace(
      `        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug`,
      `        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            def uploadStore = signingConfigs.release.storeFile
            def uploadPassword = signingConfigs.release.storePassword
            if (uploadStore == null || !uploadStore.exists() || !uploadPassword) {
                throw new GradleException(
                    "Release signing is not configured. Copy keystore.properties.example to keystore.properties in the project root and fill storeFile/storePassword/keyAlias/keyPassword."
                )
            }
            signingConfig = signingConfigs.release`
    );

    mod.modResults.contents = src;
    return mod;
  });
}

module.exports = withAndroidReleaseSigning;
