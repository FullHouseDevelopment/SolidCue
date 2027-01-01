#!/usr/bin/env bash
# Sign an already validated AAB with an explicitly provided upload key.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
unsigned="${1:?Unsigned AAB required}"
signed="${2:?Signed AAB output required}"
: "${ANDROID_KEYSTORE_BASE64:?Missing upload keystore}"
: "${ANDROID_KEYSTORE_PASSWORD:?Missing store password}"
: "${ANDROID_KEY_ALIAS:?Missing key alias}"
: "${ANDROID_KEY_PASSWORD:?Missing key password}"
test -s "$unsigned"
umask 077
keystore="$(mktemp "${RUNNER_TEMP:-/tmp}/solidcue-upload-XXXXXX.p12")"
trap 'rm -f "$keystore"' EXIT
printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$keystore"
unset ANDROID_KEYSTORE_BASE64
mkdir -p "$(dirname "$signed")"
export LC_ALL=C
jarsigner -keystore "$keystore" -storepass:env ANDROID_KEYSTORE_PASSWORD \
  -keypass:env ANDROID_KEY_PASSWORD -signedjar "$signed" "$unsigned" "$ANDROID_KEY_ALIAS"
expected="$(keytool -list -v -keystore "$keystore" -storepass:env ANDROID_KEYSTORE_PASSWORD \
  -alias "$ANDROID_KEY_ALIAS" | awk '/SHA256:/{print $2; exit}')"
test -n "$expected"
java "$root/scripts/VerifyBundle.java" "$signed" "$expected"
jarsigner -verify "$signed"
echo 'Verified all signed AAB payload entries against the upload certificate.'
