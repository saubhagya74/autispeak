#!/usr/bin/env bash
# Builds a signed AutiSpeak release APK in Azure:
#   1. az acr build  – layers app/ source onto the android-builder image (ACR Tasks)
#   2. az container  – runs the Gradle build as a one-shot Azure Container Instance (4 vCPU / 16 GB)
#   3. oras pull     – downloads the APK + build log the container pushed back to ACR
# Usage: infra/android-build/build-apk.sh [output-dir]
# Env: SRC (app dir, default app), RG, ACR, IDENTITY, SIGNING_DIR (keystore + credentials.env, never committed), ABIS
set -euo pipefail
cd "$(dirname "$0")/../.."

RG=${RG:-autispeak-rg}
ACR=${ACR:-autispeakacr20724}
IDENTITY=${IDENTITY:-autispeak-build-id}
SIGNING_DIR=${SIGNING_DIR:-$HOME/Documents/project/autispeak-signing}
OUT=${1:-dist}
ID=$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)
LOGIN="$ACR.azurecr.io"
CTX=$(mktemp -d)
trap 'rm -rf "$CTX"' EXIT

echo "== [$ID] packing source"
mkdir -p "$CTX/app"
rsync -a --exclude node_modules --exclude android --exclude ios --exclude .expo --exclude dist "${SRC:-app}/" "$CTX/app/"
printf 'ARG BASE\nFROM $BASE\nCOPY app /work/app\n' > "$CTX/Dockerfile"
az acr build -r "$ACR" -t "autispeak-src:$ID" --build-arg "BASE=$LOGIN/android-builder:2" "$CTX" --no-logs -o none

echo "== [$ID] running build in Azure Container Instances"
ID_JSON=$(az identity show -g "$RG" -n "$IDENTITY" -o json)
ID_RES=$(jq -r .id <<<"$ID_JSON"); ID_CLIENT=$(jq -r .clientId <<<"$ID_JSON")
SECURE=()
if [ -f "$SIGNING_DIR/autispeak-release.keystore" ]; then
  # shellcheck disable=SC1091
  source "$SIGNING_DIR/credentials.env"
  SECURE=(--secure-environment-variables "KEYSTORE_B64=$(base64 < "$SIGNING_DIR/autispeak-release.keystore" | tr -d '\n')"
    "AUTISPEAK_KEYSTORE_PASSWORD=$PASSWORD" "AUTISPEAK_KEY_PASSWORD=$PASSWORD" "AUTISPEAK_KEY_ALIAS=$KEY_ALIAS")
else
  echo "   (no keystore in $SIGNING_DIR – APK will be debug-signed)"
fi
NAME="autispeak-build-${ID//[^a-z0-9-]/}"
az container create -g "$RG" -n "$NAME" --image "$LOGIN/autispeak-src:$ID" \
  --assign-identity "$ID_RES" --acr-identity "$ID_RES" --os-type Linux --cpu 4 --memory 16 --restart-policy Never \
  --environment-variables "ACR=$LOGIN" "ARTIFACT=autispeak-apk:$ID" "IDENTITY_CLIENT_ID=$ID_CLIENT" "ABIS=${ABIS:-arm64-v8a,x86_64}" \
  ${SECURE[@]+"${SECURE[@]}"} -o none
trap 'rm -rf "$CTX"; az container delete -g "$RG" -n "$NAME" -y -o none' EXIT

while true; do
  STATE=$(az container show -g "$RG" -n "$NAME" --query "containers[0].instanceView.currentState.state" -o tsv)
  [ "$STATE" = "Terminated" ] && break
  sleep 30; printf '.'
done
echo
CODE=$(az container show -g "$RG" -n "$NAME" --query "containers[0].instanceView.currentState.exitCode" -o tsv)

echo "== [$ID] downloading artifacts (exit $CODE)"
mkdir -p "$OUT/$ID"
az acr login -n "$ACR" --expose-token --query accessToken -o tsv 2>/dev/null \
  | oras login "$LOGIN" -u 00000000-0000-0000-0000-000000000000 --password-stdin >/dev/null
oras pull "$LOGIN/autispeak-apk:$ID" -o "$OUT/$ID" >/dev/null
tail -5 "$OUT/$ID/build.log"
[ "$CODE" = "0" ] && ls -lh "$OUT/$ID/autispeak.apk"
exit "$CODE"
