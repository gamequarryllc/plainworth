#!/bin/bash
# Photographs the app's screens in a running Android emulator for a layout check,
# the Android twin of tools/ui_review.sh. Expects the emulator to be booted (the
# "Android build" workflow boots it) and a review APK from tools/android_build.sh.
#
#   tools/android_review.sh <review apk> <out folder>
#
# REVIEW_ONLY (optional, comma separated, like "nw,settings") photographs just the
# screens whose names start with one of those.
set -euo pipefail

apk="$1"
OUT="$2"
pkg="com.gamequarry.plainworth"
mkdir -p "$OUT"

say() { printf '\n== %s\n' "$*"; }

adb wait-for-device
adb shell 'while [ "$(getprop sys.boot_completed)" != "1" ]; do sleep 1; done'
# No animations, no keyboard suggestions in the way, a clean status bar.
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell settings put global sysui_demo_allowed 1 || true
adb shell am broadcast -a com.android.systemui.demo -e command enter > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0941 > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false > /dev/null || true
adb shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false > /dev/null || true

say "Install"
adb install -r "$apk"

links=(
  "nw-0|plainworth:///?y=0"
  "nw-1|plainworth:///?y=550"
  "nw-2|plainworth:///?y=1100"
  "sp-0|plainworth:///spending?y=0"
  "sp-1|plainworth:///spending?y=550"
)
for y in $(seq 0 600 3600); do links+=("in-nw-$y|plainworth:///insights?shot=networth&y=$y"); done
for y in $(seq 0 600 3000); do links+=("in-sp-$y|plainworth:///insights?shot=spending&y=$y"); done
links+=(
  "settings-0|plainworth:///settings?y=0"
  "settings-1|plainworth:///settings?y=550"
  "settings-2|plainworth:///settings?y=1100"
  "pro|plainworth:///pro"
  "goal|plainworth:///goal"
  "fund|plainworth:///emergency-fund"
  "update|plainworth:///update-all"
  "welcome-0|plainworth:///welcome-preview?page=0"
  "welcome-1|plainworth:///welcome-preview?page=1"
  "welcome-2|plainworth:///welcome-preview?page=2"
  "welcome-3|plainworth:///welcome-preview?page=3"
  "welcome-3-picked|plainworth:///welcome-preview?page=3&pick=1"
  "whats-new-0|plainworth:///whats-new-preview?page=0"
  "share|plainworth:///share"
  "export|plainworth:///export"
)

if [ -n "${REVIEW_ONLY:-}" ]; then
  IFS=',' read -r -a want <<< "$REVIEW_ONLY"
  kept=()
  for l in "${links[@]}"; do
    for w in "${want[@]}"; do
      w="$(echo "$w" | xargs)"
      if [ -n "$w" ] && [[ "${l%%|*}" == "$w"* ]]; then kept+=("$l"); break; fi
    done
  done
  [ ${#kept[@]} -gt 0 ] || { echo "No screen names start with: $REVIEW_ONLY" >&2; exit 1; }
  links=("${kept[@]}")
fi

# config name, night mode, font scale
configs=("dark|yes|1.0" "light|no|1.0" "big-text|yes|1.3")
[ -n "${REVIEW_ONLY:-}" ] && configs=("dark|yes|1.0" "light|no|1.0")

for cfg in "${configs[@]}"; do
  IFS='|' read -r cname night scale <<< "$cfg"
  say "$cname"
  adb shell cmd uimode night "$night"
  adb shell settings put system font_scale "$scale"
  adb shell am force-stop "$pkg"
  adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
  sleep 15
  mkdir -p "$OUT/$cname"
  # The very first screen, before any link.
  adb exec-out screencap -p > "$OUT/$cname/launch.png" || true
  for l in "${links[@]}"; do
    file="${l%%|*}"; link="${l#*|}"
    adb shell "am start -W -a android.intent.action.VIEW -d '$link' $pkg" > /dev/null 2>&1 || true
    sleep 3
    adb exec-out screencap -p > "$OUT/$cname/$file.png" || true
  done
  # Close sheets left open, so the next set starts clean.
  adb shell am force-stop "$pkg"
done

# What the app said while it ran (JavaScript errors and warnings), for the run log.
adb logcat -d -s ReactNativeJS:V ReactNative:E AndroidRuntime:E > "$OUT/logcat.txt" 2>/dev/null || true
grep -E "AndroidRuntime|Error|Exception" "$OUT/logcat.txt" | head -40 || true
say "OK: $OUT"
