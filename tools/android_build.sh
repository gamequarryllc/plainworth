#!/bin/bash
# Builds Plainworth for Android on Linux (the "Android build" workflow runs it on a
# free GitHub Ubuntu runner). Needs Node, Java 17 and the Android SDK; no Mac, no EAS.
#
#   tools/android_build.sh apk      an APK to install on a phone by hand ("sideload").
#                                   A test build: Settings has a Test Build section with
#                                   a Pro switch, because a sideloaded copy can't buy
#                                   from Google Play.
#   tools/android_build.sh review   an APK for the Android emulator with the 3-year sample
#                                   and Pro on (same as the iPhone screenshot builds), for
#                                   tools/android_review.sh to photograph.
#
# Environment:
#   VERSION        versionName (default: app.json's)
#   BUILD_NUMBER   versionCode, must go up for a phone to take the new APK as an update (default 1)
#   OUT            where the APK goes (default: a new temp folder)
#   WORK           scratch folder for logs (default: a new temp folder)
#
# Signing: the APK is signed with the standard Android debug key that `expo prebuild`
# writes, the same every time, so each new test APK installs over the last one and
# keeps the data. A Google Play upload needs our own upload key instead (not set up yet).
#
# The Android project is never kept in the repo: `expo prebuild` writes it from
# app.json and app.config.js each time (android/ is ignored by git).
set -euo pipefail

mode="${1:-apk}"
app="$(cd "$(dirname "$0")/.." && pwd)"
case "$mode" in apk|review) ;; *) echo "Mode must be apk or review" >&2; exit 2;; esac

VERSION="${VERSION:-$(node -e 'console.log(require(process.argv[1]).expo.version)' "$app/app.json")}"
echo "$VERSION" | grep -Eq '^[0-9]+(\.[0-9]+){0,2}$' || { echo "VERSION must look like 1.0.0" >&2; exit 2; }
BUILD_NUMBER="${BUILD_NUMBER:-1}"
echo "$BUILD_NUMBER" | grep -Eq '^[0-9]+$' || { echo "BUILD_NUMBER must be a whole number" >&2; exit 2; }
OUT="${OUT:-$(mktemp -d)}"
WORK="${WORK:-$(mktemp -d)}"
logs="$WORK/logs"
mkdir -p "$OUT" "$logs"

say() { printf '\n== %s\n' "$*"; }
quiet() {
  local log="$1"; shift
  if "$@" > "$log" 2>&1; then return 0; fi
  echo "$1 failed. Errors:" >&2
  grep -nE '(^|[^a-z])error:|^e: |> Task .* FAILED|Process .* finished with non-zero|expo-modules-autolinking|Error: ' "$log" | grep -v '^[0-9]*:w: ' | head -60 >&2 || true
  # Gradle's own summary, without the Java stack.
  awk '/What went wrong/{f=1} /^\* Try:/{f=0} f' "$log" | head -40 >&2 || true
  grep -E '^Caused by: ' "$log" | sort -u | head -20 >&2 || true
  echo "--- last lines of $(basename "$log") (no stack) ---" >&2
  grep -vE '^\s+at ' "$log" | tail -40 >&2
  return 1
}

say "Tools"
echo "node $(node --version)"
java -version 2>&1 | head -1
echo "Android SDK: ${ANDROID_HOME:-${ANDROID_SDK_ROOT:-not set}}"

say "Install the app's packages"
(cd "$app" && quiet "$logs/npm.log" npm ci --no-audit --no-fund)

say "Write the Android project (expo prebuild)"
rm -rf "$app/android"
export APP_VERSION="$VERSION" APP_BUILD_NUMBER="$BUILD_NUMBER"
(cd "$app" && CI=1 quiet "$logs/prebuild.log" npx expo prebuild --platform android --no-install)
# prebuild also rewrites package.json's scripts; keep the repo's own.
(cd "$app" && git checkout -- package.json 2>/dev/null || true)

# What this build bakes into the JavaScript.
rm -f "$app/.env.local"
if [ "$mode" = "review" ]; then
  echo "EXPO_PUBLIC_STORE_SHOTS=1" > "$app/.env.local"
  archs="x86_64"
else
  echo "EXPO_PUBLIC_TEST_BUILD=1" > "$app/.env.local"
  # Every Android phone from the last several years is 64-bit ARM.
  archs="arm64-v8a"
fi

# The runner has 16 GB; React Native's release build wants more than Gradle's default.
# (prebuild leaves the file without a final newline, hence the first echo)
{
  echo
  echo "org.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=1g"
  echo "reactNativeArchitectures=$archs"
} >> "$app/android/gradle.properties"

say "Build the APK ($mode: $archs, version $VERSION, build $BUILD_NUMBER)"
# Downloads are retried, and the whole build is tried up to three times:
# Maven Central and the Gradle plugin server sometimes turn a runner away for a moment.
net="-Dorg.gradle.internal.repository.max.retries=6 -Dorg.gradle.internal.repository.initial.backoff=2000 -Dorg.gradle.internal.http.connectionTimeout=60000 -Dorg.gradle.internal.http.socketTimeout=60000"
built=""
for try in 1 2 3; do
  if (cd "$app/android" && quiet "$logs/gradle-$try.log" ./gradlew assembleRelease --no-daemon --stacktrace $net); then built=1; break; fi
  echo "Build try $try failed; trying again…" >&2
  sleep $((try * 30))
done
[ -n "$built" ] || exit 1
rm -f "$app/.env.local"

apk="$app/android/app/build/outputs/apk/release/app-release.apk"
[ -s "$apk" ] || { echo "No APK was made" >&2; exit 1; }
suffix=""; [ "$mode" = review ] && suffix="-review"
name="plainworth-$VERSION-$BUILD_NUMBER$suffix.apk"
cp "$apk" "$OUT/$name"

say "Check"
aapt="$(ls -d "${ANDROID_HOME:-$ANDROID_SDK_ROOT}"/build-tools/*/aapt2 2>/dev/null | sort -V | tail -1 || true)"
if [ -n "$aapt" ]; then "$aapt" dump badging "$OUT/$name" | grep -E "^(package|sdkVersion|targetSdkVersion|native-code)" || true; fi
echo "size $(du -h "$OUT/$name" | cut -f1)"
echo "== OK: $OUT/$name"
