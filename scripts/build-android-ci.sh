#!/usr/bin/env bash
# Build the native Android shell (no Capacitor or global Gradle installation needed).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
bash scripts/sync-assets-for-ci.sh
(
  cd android
  java -classpath gradle/wrapper/gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain --no-daemon assembleDebug testDebugUnitTest
)
apk="$root/android/app/build/outputs/apk/debug/app-debug.apk"
aapt="${ANDROID_BUILD_TOOLS_DIR:?Set ANDROID_BUILD_TOOLS_DIR to the installed Android build-tools directory}/aapt"
badging="$("$aapt" dump badging "$apk")"
if [[ "$badging" != "package: name='dev.fullhouse.solidcue'"* ]]; then
  echo "Unexpected APK package: ${badging%%$'\n'*}" >&2
  exit 1
fi
echo "Verified APK application ID: dev.fullhouse.solidcue"
