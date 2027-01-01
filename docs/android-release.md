# Android release pipeline

SolidCue has two separate workflows:

- **Release APK** preserves existing tag-triggered GitHub sideload downloads. It builds a debug APK, not a Play Store artifact.
- **Android Play release** (`.github/workflows/release-android.yml`) builds a release-variant AAB, validates its structure and packaged identity/version with checksum-pinned Bundletool, then signs on a separate runner using the `android-signing` environment. No Play Store upload is performed.

## One-time setup

Create an `android-signing` GitHub Actions environment. Restrict its deployment branches to `main` and configure required reviewers if available. Add these environment secrets using SolidCue’s own persistent Play upload key (do not reuse another app's key):

- `ANDROID_KEYSTORE_BASE64`: base64-encoded keystore
- `ANDROID_KEYSTORE_PASSWORD`: keystore password
- `ANDROID_KEY_ALIAS`: alias
- `ANDROID_KEY_PASSWORD`: key password

Keep a secure offline backup. If Play already has an upload certificate for `dev.fullhouse.solidcue`, use the corresponding key. This repository does not create, change, or register production keys automatically.

## Build a release

1. Merge all intended changes to `main` and verify CI.
2. In Actions, open **Android Play release**, select `main`, and choose **Run workflow**.
3. Enter a three-part numeric version name and an unused Play version code (positive integer, at most 2,100,000,000; higher than all previously uploaded codes). The build uses these values without changing source files.
4. Approve the signing environment when required. Download the `android-release` artifact containing `app-release.aab`, `SHA256SUMS`, `version-name.txt`, `version-code.txt`, and `commit.txt`. Verify the checksum before uploading to Play Console.
5. Upload the AAB to the intended Play track and test installation and cue playback before promoting. Upload is intentionally manual.

The unsigned artifact is retained for one day; the signed release artifact for 30 days. PR CI compiles and validates an unsigned AAB and exercises the same signing code with a disposable test key; it has no production signing secrets.

The canonical application ID is `dev.fullhouse.solidcue`. Older `com.stageplay.app` installs cannot update in place. Debug-signed sideload APKs are likewise not interchangeable with Play-signed builds.
