// Config plugin: signs release builds with an upload keystore supplied through
// environment variables (never committed), and allows cleartext ws:// so the
// Developer page can reach a local dev-control server on the LAN/emulator host.
const { withAppBuildGradle, withAndroidManifest } = require('expo/config-plugins');

const SIGNING_BLOCK = `
        release {
            if (System.getenv('AUTISPEAK_KEYSTORE')) {
                storeFile file(System.getenv('AUTISPEAK_KEYSTORE'))
                storePassword System.getenv('AUTISPEAK_KEYSTORE_PASSWORD')
                keyAlias System.getenv('AUTISPEAK_KEY_ALIAS')
                keyPassword System.getenv('AUTISPEAK_KEY_PASSWORD')
            }
        }`;

function withReleaseSigning(config) {
  config = withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (!gradle.includes('AUTISPEAK_KEYSTORE')) {
      gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING_BLOCK}`);
      gradle = gradle.replace(
        /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
        "$1signingConfig System.getenv('AUTISPEAK_KEYSTORE') ? signingConfigs.release : signingConfigs.debug",
      );
      if (!gradle.includes("signingConfigs.release : signingConfigs.debug")) {
        throw new Error('with-release-signing: could not patch release signingConfig');
      }
    }
    mod.modResults.contents = gradle;
    return mod;
  });

  return withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (app) app.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });
}

module.exports = withReleaseSigning;
