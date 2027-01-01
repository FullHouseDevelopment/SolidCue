#!/usr/bin/env bash
# Build and validate the Play release bundle without access to signing secrets.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
: "${ANDROID_VERSION_NAME:?Release version name required}"
: "${ANDROID_VERSION_CODE:?Release version code required}"
[[ "$ANDROID_VERSION_NAME" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ "$ANDROID_VERSION_CODE" =~ ^[1-9][0-9]{0,9}$ ]]
(( ANDROID_VERSION_CODE <= 2100000000 ))
if [[ "${1:-}" != "--assets-ready" ]]; then
  bash scripts/sync-assets-for-ci.sh
fi
(
  cd android
  java -classpath gradle/wrapper/gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain --no-daemon :app:bundleRelease
)
bundle="$root/android/app/build/outputs/bundle/release/app-release.aab"
test -s "$bundle"
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
curl --fail --location --silent --show-error --retry 3 \
  https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar \
  --output "$temp/bundletool.jar"
printf '%s  %s\n' a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29 "$temp/bundletool.jar" | sha256sum --check
java -jar "$temp/bundletool.jar" validate --bundle="$bundle"
java -jar "$temp/bundletool.jar" dump manifest --bundle="$bundle" --module=base > "$temp/manifest.xml"
python3 - "$temp/manifest.xml" <<'PY'
import os
import sys
import xml.etree.ElementTree as ET
manifest = ET.parse(sys.argv[1]).getroot()
android = '{http://schemas.android.com/apk/res/android}'
expected = {
    'package': 'dev.fullhouse.solidcue',
    android + 'versionName': os.environ['ANDROID_VERSION_NAME'],
    android + 'versionCode': os.environ['ANDROID_VERSION_CODE'],
}
for attribute, value in expected.items():
    if manifest.get(attribute) != value:
        raise SystemExit(f'Unexpected manifest {attribute}: {manifest.get(attribute)!r}, expected {value!r}')
print('Verified AAB application ID and version:', expected['package'], expected[android + 'versionName'], expected[android + 'versionCode'])
PY
