#!/usr/bin/env bash
# Runs inside the Azure Container Instance. App source is baked into the image at /work/app.
# Env: ACR (login server), ARTIFACT (repo:tag to push), IDENTITY_CLIENT_ID (user-assigned
# identity with AcrPush), optional KEYSTORE_B64 + AUTISPEAK_KEYSTORE_PASSWORD/KEY_ALIAS/KEY_PASSWORD.
set -euo pipefail
mkdir -p /out
exec > >(tee -a /out/build.log) 2>&1

acr_login() {
  local aad refresh
  aad=$(curl -fsS -H Metadata:true "http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&resource=https://management.azure.com/&client_id=$IDENTITY_CLIENT_ID" | python3 -c 'import sys,json;print(json.load(sys.stdin)["access_token"])')
  refresh=$(curl -fsS -X POST "https://$ACR/oauth2/exchange" -d "grant_type=access_token&service=$ACR&access_token=$aad" | python3 -c 'import sys,json;print(json.load(sys.stdin)["refresh_token"])')
  oras login "$ACR" -u 00000000-0000-0000-0000-000000000000 --password-stdin <<<"$refresh" >/dev/null
}
publish() { # push whatever is in /out (log always, apk if built)
  status=$?
  echo "exit=$status"
  cd /out && acr_login && oras push "$ACR/$ARTIFACT" --artifact-type application/vnd.autispeak.build ./* >/dev/null && echo "pushed $ACR/$ARTIFACT"
  exit $status
}
trap publish EXIT

cd /work/app
npm ci --no-audit --no-fund

if [ -n "${KEYSTORE_B64:-}" ]; then
  echo "$KEYSTORE_B64" | base64 -d > /work/release.keystore
  export AUTISPEAK_KEYSTORE=/work/release.keystore
fi
unset KEYSTORE_B64

echo "== prebuild"
CI=1 npx expo prebuild --platform android --clean --no-install

echo "== gradle"
cd android
./gradlew --no-daemon assembleRelease -PreactNativeArchitectures="${ABIS:-arm64-v8a,x86_64}"

APK=app/build/outputs/apk/release/app-release.apk
"$(ls -d "$ANDROID_HOME"/build-tools/*/ | tail -1)apksigner" verify --print-certs "$APK" | head -3
cp "$APK" /out/autispeak.apk
echo "== done $(du -h /out/autispeak.apk | cut -f1)"
