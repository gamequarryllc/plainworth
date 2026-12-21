#!/bin/bash
# Photographs the app's screens in the iOS Simulator for a layout review: a small
# iPhone (SE) and a big one, dark and light, and larger text sizes. Uses the same
# screenshot build as tools/store_shots.sh (opens filled with the 3-year sample,
# Pro on), and the store-shots-only `y` link parameter to scroll each screen.
#
#   tools/ui_review.sh [out folder]
#
# REVIEW_ONLY (optional, comma separated, like "nw,settings") photographs just the
# screens whose names start with one of those, on the SE and the big iPhone in
# dark and light, which takes minutes instead of the whole review.
#
# REVIEW_DEVICES (optional): blank = the iPhones above; "ipad" = the biggest and
# smallest iPads, portrait and landscape, dark and light; "duo" = the foldable
# iPhone Simulator, if this Xcode has one.
#
# Nothing is signed and nothing is uploaded here.
set -euo pipefail

app="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$(mktemp -d)}"
WORK="${WORK:-$(mktemp -d)}"
mkdir -p "$OUT" "$WORK/logs"
logs="$WORK/logs"
bundle="$(node -e 'console.log(require(process.argv[1]).expo.ios.bundleIdentifier)' "$app/app.json")"

say() { printf '\n== %s\n' "$*"; }
quiet() {
  local log="$1"; shift
  if "$@" > "$log" 2>&1; then return 0; fi
  echo "$1 failed:" >&2
  grep -nE 'error:|\*\* .*FAILED \*\*' "$log" | head -40 >&2 || true
  tail -40 "$log" >&2
  return 1
}

say "Install the app's packages"
(cd "$app" && quiet "$logs/npm.log" npm ci --no-audit --no-fund)

say "Write the Xcode project (expo prebuild)"
rm -rf "$app/ios"
(cd "$app" && CI=1 quiet "$logs/prebuild.log" npx expo prebuild --platform ios --no-install)
(cd "$app/ios" && quiet "$logs/pods.log" pod install)
workspace="$(ls -d "$app"/ios/*.xcworkspace | head -1)"
name="$(basename "$workspace" .xcworkspace)"

say "Build for the Simulator (screenshot mode)"
export EXPO_PUBLIC_STORE_SHOTS=1
echo "EXPO_PUBLIC_STORE_SHOTS=1" > "$app/.env.local"
quiet "$logs/build.log" xcodebuild -workspace "$workspace" -scheme "$name" -configuration Release \
  -sdk iphonesimulator -destination "generic/platform=iOS Simulator" -derivedDataPath "$WORK/dd" \
  build CODE_SIGNING_ALLOWED=NO
built="$WORK/dd/Build/Products/Release-iphonesimulator/$name.app"
[ -s "$built/main.jsbundle" ] || { echo "No JavaScript bundle in the app" >&2; exit 1; }

runtime="$(xcrun simctl list runtimes available -j | python3 -c '
import json,sys
rs=[r for r in json.load(sys.stdin)["runtimes"] if r.get("platform","iOS")=="iOS" and r["isAvailable"]]
rs.sort(key=lambda r:[int(x) for x in r["version"].split(".")])
print(rs[-1]["identifier"])')"
# The smallest and the biggest iPhones this runtime supports.
read -r small big < <(xcrun simctl list devicetypes -j | python3 -c '
import json,re,sys
ts=[t["identifier"] for t in json.load(sys.stdin)["devicetypes"]]
se=[t for t in ts if "iPhone-SE" in t]
small=(sorted(se)[-1] if se else [t for t in ts if re.search(r"iPhone-1\d(e|-mini)?$",t)][0])
mx=sorted([t for t in ts if re.search(r"iPhone-\d+-Pro-Max$",t)],key=lambda t:int(re.findall(r"\d+",t)[0]))
print(small, mx[-1])')
echo "runtime $runtime, small $small, big $big"
# The biggest and smallest iPads, and a foldable iPhone if this Xcode has one.
read -r ipad_big ipad_mid ipad_small duo < <(xcrun simctl list devicetypes -j | python3 -c '
import json,re,sys
ts=[t["identifier"] for t in json.load(sys.stdin)["devicetypes"]]
pro=[t for t in ts if re.search(r"iPad-Pro-13",t)] or [t for t in ts if "iPad-Pro" in t]
mid=[t for t in ts if re.search(r"iPad-Pro-11",t)] or [t for t in ts if "iPad-Air-11" in t] or pro
mini=[t for t in ts if "iPad-mini" in t] or [t for t in ts if "iPad" in t]
duo=[t for t in ts if re.search(r"duo|fold",t,re.I)]
print(sorted(pro)[-1] if pro else "-", sorted(mid)[-1] if mid else "-", sorted(mini)[-1] if mini else "-", sorted(duo)[-1] if duo else "-")')
echo "iPads $ipad_big $ipad_mid $ipad_small, foldable $duo"

links=(
  "nw-0|plainworth:///?y=0"
  "nw-1|plainworth:///?y=550"
  "nw-2|plainworth:///?y=1100"
  "sp-0|plainworth:///spending?y=0"
  "sp-1|plainworth:///spending?y=550"
)
for y in $(seq 0 450 4050); do links+=("in-nw-$y|plainworth:///insights?shot=networth&y=$y"); done
for y in $(seq 0 450 3600); do links+=("in-sp-$y|plainworth:///insights?shot=spending&y=$y"); done
links+=(
  "settings-0|plainworth:///settings?y=0"
  "settings-1|plainworth:///settings?y=550"
  "settings-2|plainworth:///settings?y=1100"
  "goal|plainworth:///goal"
  "fund|plainworth:///emergency-fund"
  "welcome-0|plainworth:///welcome-preview?page=0"
  "welcome-1|plainworth:///welcome-preview?page=1"
  "welcome-2|plainworth:///welcome-preview?page=2"
  "welcome-3|plainworth:///welcome-preview?page=3"
  "welcome-4|plainworth:///welcome-preview?page=4"
  "welcome-4-picked|plainworth:///welcome-preview?page=4&pick=1"
  "welcome-5|plainworth:///welcome-preview?page=5"
  "whats-new-0|plainworth:///whats-new-preview?page=0"
  "whats-new-1|plainworth:///whats-new-preview?page=1"
  "whats-new-2|plainworth:///whats-new-preview?page=2"
  "whats-new-3|plainworth:///whats-new-preview?page=3"
  "whats-new-4|plainworth:///whats-new-preview?page=4"
  "whats-new-5|plainworth:///whats-new-preview?page=5"
  "whats-new-free-0|plainworth:///whats-new-preview?page=0&free=1"
  "whats-new-free-1|plainworth:///whats-new-preview?page=1&free=1"
  "whats-new-free-2|plainworth:///whats-new-preview?page=2&free=1"
  "whats-new-free-3|plainworth:///whats-new-preview?page=3&free=1"
  "whats-new-free-4|plainworth:///whats-new-preview?page=4&free=1"
  "whats-new-free-5|plainworth:///whats-new-preview?page=5&free=1"
  "pro|plainworth:///pro"
  "pro-free|plainworth:///pro?free=1"
  "pro-free-1|plainworth:///pro?free=1&y=550"
  "share|plainworth:///share"
  "export|plainworth:///export"
  "insets|plainworth:///?insets=1"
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

# config name, device type, appearance, text size
configs=(
  "se-dark|$small|dark|large"
  "se-light|$small|light|large"
  "se-xxxl|$small|dark|extra-extra-extra-large"
  "se-ax|$small|dark|accessibility-large"
  "max-dark|$big|dark|large"
)
if [ -n "${REVIEW_ONLY:-}" ]; then
  configs=("se-dark|$small|dark|large" "se-light|$small|light|large" "max-dark|$big|dark|large")
fi
if [ -n "${REVIEW_DEVICES:-}" ] && [ -z "${REVIEW_ONLY:-}" ]; then
  # The big screens: each page once or twice, which is what the layout check needs.
  keep="nw-0 nw-1 sp-0 sp-1 in-nw-0 in-nw-450 in-nw-900 in-nw-1350 in-nw-1800 in-sp-0 in-sp-450 in-sp-900 settings-0 goal fund welcome-0 welcome-4 whats-new-0 share export insets"
  kept=()
  for l in "${links[@]}"; do [[ " $keep " == *" ${l%%|*} "* ]] && kept+=("$l"); done
  links=("${kept[@]}")
fi
if [ -n "${REVIEW_DEVICES:-}" ]; then
  configs=()
  IFS=',' read -r -a kinds <<< "$REVIEW_DEVICES"
  for kind in "${kinds[@]}"; do
    case "$(echo "$kind" | xargs)" in
      ipad)
        configs+=(
          "ipad13-landscape-dark|$ipad_big|dark|large|landscape"
          "ipad13-portrait-light|$ipad_big|light|large"
          "ipad13-landscape-light|$ipad_big|light|large|landscape"
          "ipad11-portrait-dark|$ipad_mid|dark|large"
          "ipad11-landscape-light|$ipad_mid|light|large|landscape"
          "ipadmini-portrait-dark|$ipad_small|dark|large"
        ) ;;
      duo)
        if [ "$duo" = "-" ]; then echo "This Xcode has no foldable iPhone Simulator" >&2
        else configs+=("duo-open-dark|$duo|dark|large|open" "duo-open-light|$duo|light|large|open"); fi ;;
      duo-folded)
        if [ "$duo" = "-" ]; then echo "This Xcode has no foldable iPhone Simulator" >&2
        else configs+=("duo-dark|$duo|dark|large" "duo-light|$duo|light|large"); fi ;;
      ipad13)
        configs+=(
          "ipad13-portrait-dark|$ipad_big|dark|large"
          "ipad13-landscape-light|$ipad_big|light|large|landscape"
        ) ;;
      ipad-landscape)
        configs+=(
          "ipad13-landscape-dark|$ipad_big|dark|large|landscape"
          "ipad11-landscape-light|$ipad_mid|light|large|landscape"
        ) ;;
      iphone)
        configs+=("se-dark|$small|dark|large" "max-dark|$big|dark|large") ;;
    esac
  done
fi

# Turns the Simulator on its side through the Simulator app's Device menu
# (simctl can't rotate). The runner's session allows UI scripting.
rotate() {
  local udid="$1" dir app name
  # Where the Simulator app lives moves between Xcode versions: look for it.
  dir="$(dirname "$(dirname "$(xcode-select -p)")")"
  app="$( { mdfind "kMDItemCFBundleIdentifier == 'com.apple.iphonesimulator'" 2>/dev/null; \
            find "$dir" /Applications -maxdepth 6 \( -name 'Simulator.app' -o -name '*Device Hub*.app' \) 2>/dev/null; } | grep -i "$dir" | head -1)"
  [ -n "$app" ] || app="$(find "$dir" /Applications /System/Applications -maxdepth 6 \( -name 'Simulator.app' -o -name '*Device Hub*.app' \) 2>/dev/null | head -1)"
  [ -n "$app" ] || { echo "No Simulator app found to rotate with"; return 0; }
  name="$(basename "$app" .app)"
  echo "rotating with $name"
  open -a "$app" --args -CurrentDeviceUDID "$udid" || true
  sleep 12
  osascript -e "tell application \"$app\" to activate" || true
  sleep 1
  osascript -e "tell application \"System Events\" to tell process \"$name\" to click menu item \"Rotate Left\" of menu \"Device\" of menu bar 1" \
    || osascript -e 'tell application "System Events" to key code 123 using command down' \
    || echo "Could not rotate"
  sleep 4
}
xcrun simctl help ui 2>&1 | grep -E "^    [a-z_]+" || true

# Gives up on a command after some seconds (macOS has no `timeout`).
limit() { local secs="$1"; shift; perl -e 'alarm shift; exec @ARGV' "$secs" "$@"; }

shoot_config() {
  local cname="$1" dev="$2" look="$3" size="$4" turn="$5"
  # Some devices (the foldable) come with their own runtime: use the newest one that supports the device.
  devruntime="$(xcrun simctl list runtimes available -j | python3 -c '
import json,sys
dev=sys.argv[1]
rs=[r for r in json.load(sys.stdin)["runtimes"] if r.get("platform","iOS")=="iOS" and r["isAvailable"]
    and any(t.get("identifier")==dev for t in r.get("supportedDeviceTypes",[]))]
rs.sort(key=lambda r:[int(x) for x in r["version"].split(".")])
print(rs[-1]["identifier"] if rs else "")' "$dev")"
  [ -n "$devruntime" ] || devruntime="$runtime"
  echo "device $dev on $devruntime"
  udid="$(xcrun simctl create "Review $cname" "$dev" "$devruntime")" || { echo "Could not make a $dev Simulator; skipping $cname"; return 1; }
  python3 - "$HOME/Library/Developer/CoreSimulator/Devices/$udid/data/Library/Preferences" "$bundle" <<'PY'
import os, plistlib, sys
folder, bundle = sys.argv[1], sys.argv[2]
os.makedirs(folder, exist_ok=True)
with open(os.path.join(folder, "com.apple.launchservices.schemeapproval.plist"), "wb") as f:
    plistlib.dump({"com.apple.CoreSimulator.CoreSimulatorBridge-->plainworth": bundle}, f)
PY
  echo "boot $(date +%T)"
  xcrun simctl boot "$udid"
  limit 600 xcrun simctl bootstatus "$udid" | tail -3
  echo "booted $(date +%T)"
  xcrun simctl ui "$udid" appearance "$look"
  xcrun simctl ui "$udid" content_size "$size" || echo "content_size $size not supported"
  xcrun simctl status_bar "$udid" override --time "9:41" --batteryState charged --batteryLevel 100 || true
  echo "install $(date +%T)"
  limit 300 xcrun simctl install "$udid" "$built"
  limit 120 xcrun simctl launch "$udid" "$bundle"
  sleep 12
  if [ "${turn:-}" = landscape ]; then rotate "$udid"; fi
  # open = unfold the foldable (it boots folded); the app moves to the big inner screen.
  if [ "${turn:-}" = open ]; then
    [ -x "$WORK/duo_hinge" ] || clang -fobjc-arc -framework Foundation -o "$WORK/duo_hinge" "$app/tools/duo_hinge.m"
    limit 60 "$WORK/duo_hinge" -d "$udid" flat || echo "unfold failed"
    sleep 12
    xcrun simctl io "$udid" enumerate 2>&1 | head -30 || true
  fi
  mkdir -p "$OUT/$cname"
  for l in "${links[@]}"; do
    file="${l%%|*}"; link="${l#*|}"
    limit 60 xcrun simctl openurl "$udid" "$link" || echo "openurl $file failed"
    sleep 3
    # A foldable has two screens: the big inner one is the picture, the outer
    # one is kept next to it as name-outer.
    if ! xcrun simctl io "$udid" screenshot --type=png "$OUT/$cname/$file.png" > "$WORK/shot.log" 2>&1; then
      read -r inner outer < <(python3 -c '
import re,sys
ds=[(int(n),int(w)*int(h)) for n,w,h in re.findall(r"--display=(\d+).*?(\d+)x(\d+)",open(sys.argv[1]).read())]
ds.sort(key=lambda d:-d[1])
print(ds[0][0] if ds else "", ds[1][0] if len(ds)>1 else "")' "$WORK/shot.log")
      if [ -n "$inner" ]; then
        xcrun simctl io "$udid" screenshot --type=png --display="$inner" "$OUT/$cname/$file.png" > /dev/null 2>&1 || echo "screenshot $file failed"
        [ -n "$outer" ] && { xcrun simctl io "$udid" screenshot --type=png --display="$outer" "$OUT/$cname/$file-outer.png" > /dev/null 2>&1 || true; }
      else
        echo "screenshot $file failed:"; head -5 "$WORK/shot.log"
      fi
    fi
  done
  # Which way the pictures came out, for the log.
  first="$(ls "$OUT/$cname"/*.png 2>/dev/null | head -1)"
  if [ -n "$first" ]; then sips -g pixelWidth -g pixelHeight "$first" | tail -2 | tr '\n' ' '; echo; fi
  if [ "${turn:-}" = landscape ]; then killall Simulator "Device Hub" > /dev/null 2>&1 || true; sleep 3; fi
  xcrun simctl shutdown "$udid" > /dev/null 2>&1 || true
  xcrun simctl delete "$udid" > /dev/null 2>&1 || true
}

for cfg in "${configs[@]}"; do
  IFS='|' read -r cname dev look size turn <<< "$cfg"
  say "$cname"
  # One device that won't start doesn't stop the others.
  ( set -e; shoot_config "$cname" "$dev" "$look" "$size" "${turn:-}" ) || {
    echo "$cname failed; going on"
    xcrun simctl shutdown all > /dev/null 2>&1 || true
  }
done
say "OK: $OUT"
