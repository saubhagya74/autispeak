#!/usr/bin/env bash
# Build the Android APK in Docker. Output: ./out/autispeak.apk
#   API_URL=http://192.168.1.50:3000/api scripts/build-apk.sh
#   SIGNING_DIR=~/autispeak-signing scripts/build-apk.sh   # folder with *.keystore + credentials.env
set -euo pipefail
cd "$(dirname "$0")/.."
API_URL="${API_URL:-http://10.0.2.2:3000/api}"
DEV_URL="${DEV_URL:-ws://10.0.2.2:8787/ws}"

docker build -t autispeak-android docker/android
mkdir -p out
args=(--rm -v "$PWD/app:/src:ro" -v "$PWD/out:/out" -v autispeak-gradle:/root/.gradle -v autispeak-npm:/root/.npm
      -e EXPO_PUBLIC_API_BASE_URL="$API_URL" -e EXPO_PUBLIC_DEV_SERVER_URL="$DEV_URL" -e ABIS="${ABIS:-arm64-v8a,x86_64}")
if [ -n "${SIGNING_DIR:-}" ]; then
  # credentials.env holds PASSWORD=... and KEY_ALIAS=...
  set -a; . "$SIGNING_DIR/credentials.env"; set +a
  args+=(-v "$SIGNING_DIR:/signing:ro" -e AUTISPEAK_KEYSTORE_PASSWORD="$PASSWORD"
         -e AUTISPEAK_KEY_PASSWORD="$PASSWORD" -e AUTISPEAK_KEY_ALIAS="$KEY_ALIAS")
fi
docker run "${args[@]}" autispeak-android
ls -lh out/autispeak.apk
