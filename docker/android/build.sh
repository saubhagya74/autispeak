#!/usr/bin/env bash
# Runs inside the autispeak-android container.
#   /src      app source (read-only bind mount of ./app)
#   /out      output folder: autispeak.apk + build.log
#   /signing  optional, read-only: <name>.keystore (+ env AUTISPEAK_KEYSTORE_PASSWORD,
#             AUTISPEAK_KEY_ALIAS, AUTISPEAK_KEY_PASSWORD). Without it the APK is debug-signed.
# Env: EXPO_PUBLIC_API_BASE_URL, EXPO_PUBLIC_DEV_SERVER_URL (baked into the JS bundle), ABIS.
set -euo pipefail
mkdir -p /out
exec > >(tee /out/build.log) 2>&1

echo "== copy source"
rsync -a --delete --exclude node_modules --exclude android --exclude ios --exclude .expo /src/ /work/app/
cd /work/app
npm ci --no-audit --no-fund

KS=$(ls /signing/*.keystore /signing/*.jks 2>/dev/null | head -1 || true)
if [ -n "$KS" ]; then
  export AUTISPEAK_KEYSTORE="$KS"
  echo "== signing with $KS"
else
  echo "== no keystore in /signing: APK will be debug-signed (fine for testing)"
fi
echo "== API: ${EXPO_PUBLIC_API_BASE_URL:-<default http://10.0.2.2:3000/api>}"

echo "== prebuild"
CI=1 npx expo prebuild --platform android --clean --no-install

echo "== gradle"
cd android
./gradlew --no-daemon assembleRelease -PreactNativeArchitectures="${ABIS:-arm64-v8a,x86_64}"

APK=app/build/outputs/apk/release/app-release.apk
"$(ls -d "$ANDROID_HOME"/build-tools/*/ | tail -1)apksigner" verify --print-certs "$APK" | head -3
cp "$APK" /out/autispeak.apk
echo "== done $(du -h /out/autispeak.apk | cut -f1) -> out/autispeak.apk"
