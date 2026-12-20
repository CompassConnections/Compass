#!/bin/bash
#
# Drive a debug Android build into the app-update states (docs/app-updates.md, "Testing it") against
# a local API, without editing the thresholds in common/src/app-version.ts.
#
# The build runs in dev mode against `localhost`, and `adb reverse` carries the phone's (or the
# emulator's) ports 3000 and 8088 over USB to this machine. That works the same for an emulator and a
# handset, needs no LAN address, and keeps the page on a `localhost` origin, which the dev server and
# the API's CORS already accept.
#
#   yarn app-update-dev install <serial> [--replace]  # dev-mode sync, debug build, install, adb reverse
#   yarn app-update-dev web                           # the web dev server on :3000
#   yarn app-update-dev api <off|recommended|minimum|latest>
#                                                     # the API on :8088, that threshold raised to 99.0.0
#   yarn app-update-dev restore <serial>              # shell back to the bundled export, ports released
#
# Switch states by stopping `api` and starting it with another one, then wait a minute (the response
# is cached for 60 seconds) and bring the app back to the foreground.
#
# `install` refuses to replace an existing Compass install unless given --replace: a debug build is
# signed with the debug key, so replacing a store install means uninstalling it first, which wipes its
# data and sign-in. `restore` prints the commands to remove the debug build; it does not run them.

set -euo pipefail
cd "$(dirname "$0")/.."

PACKAGE=com.compassconnections.app
DOTENV=(npx dotenv -e .env.dev -e .env.local -e .env --)

port_in_use() { ss -ltn "sport = :$1" | grep -q LISTEN; }

need_serial() {
  if [ -z "${1:-}" ]; then
    echo "error: give the device serial (adb devices)" >&2
    exit 1
  fi
}

case "${1:-}" in
  install)
    serial="${2:-}"
    need_serial "$serial"
    replace="${3:-}"
    # The page from http://localhost:3000; the web code then calls the API at localhost:8088 (it does
    # whenever it is compiled without NEXT_PUBLIC_LOCAL_ANDROID / NEXT_PUBLIC_WEBVIEW_DEV_PHONE).
    NEXT_PUBLIC_WEBVIEW_DEV_PHONE=1 NEXT_PUBLIC_DEV_LAN_IP=localhost ./scripts/cap.sh sync android
    (cd android && ./gradlew assembleDebug)
    apk=android/app/build/outputs/apk/debug/app-debug.apk
    if adb -s "$serial" shell pm list packages "$PACKAGE" | grep -q "package:$PACKAGE\$"; then
      if [ "$replace" != "--replace" ]; then
        echo "error: $PACKAGE is already installed on $serial. Pass --replace to install over it" >&2
        echo "(a store install has to be uninstalled first, which wipes its data and sign-in)." >&2
        exit 1
      fi
      if ! adb -s "$serial" install -r "$apk"; then
        echo "install -r failed (a store install is signed with another key): uninstalling first" >&2
        adb -s "$serial" uninstall "$PACKAGE"
        adb -s "$serial" install "$apk"
      fi
    else
      adb -s "$serial" install "$apk"
    fi
    adb -s "$serial" reverse tcp:3000 tcp:3000
    adb -s "$serial" reverse tcp:8088 tcp:8088
    echo "Installed. Now run 'yarn app-update-dev web' and 'yarn app-update-dev api off' (two terminals)."
    ;;

  web)
    if port_in_use 3000; then
      echo "Port 3000 is in use; that web server will do if it runs this checkout." >&2
      exit 1
    fi
    exec "${DOTENV[@]}" env NEXT_PUBLIC_FIREBASE_ENV=DEV yarn --cwd=web serve
    ;;

  api)
    state="${2:-}"
    case "$state" in
      off) overrides=() ;;
      recommended | minimum | latest)
        field=$(echo "$state" | tr '[:lower:]' '[:upper:]')
        overrides=("APP_${field}_VERSION_ANDROID=99.0.0" "APP_${field}_VERSION_IOS=99.0.0")
        ;;
      *)
        echo "usage: $0 api <off|recommended|minimum|latest>" >&2
        exit 1
        ;;
    esac
    if port_in_use 8088; then
      echo "Port 8088 is in use (another API, perhaps 'yarn dev'); stop it first." >&2
      exit 1
    fi
    echo "API on :8088 with: ${overrides[*]:-no override}"
    exec "${DOTENV[@]}" env ENVIRONMENT=DEV "${overrides[@]}" yarn --cwd=backend/api dev
    ;;

  restore)
    serial="${2:-}"
    need_serial "$serial"
    adb -s "$serial" reverse --remove tcp:3000 || true
    adb -s "$serial" reverse --remove tcp:8088 || true
    # No dev env: `server` goes back to {}, so the next build loads the bundled export again.
    ./scripts/cap.sh sync android
    echo
    echo "The debug build is still installed on $serial and now has no server to load. To remove it:"
    echo "  adb -s $serial uninstall $PACKAGE"
    echo "then install Compass from Google Play again."
    ;;

  *)
    sed -n '2,23p' "$0"
    exit 1
    ;;
esac
