#!/bin/bash
# Run in the Flow directory with the Debug simulator app and a local FastAPI server.
set -euo pipefail
APP_PATH=$1
DEVICE=$(xcrun simctl list devices available --json | python -c '
import json, sys
versions = json.load(sys.stdin)["devices"]
for version in sorted(versions, reverse=True):
    if ".iOS-" not in version:
        continue
    for device in versions[version]:
        if device["name"].startswith("iPhone") and device["isAvailable"]:
            print(device["udid"])
            sys.exit()
sys.exit("An iPhone simulator is required")
')
xcrun simctl boot "$DEVICE"
trap 'xcrun simctl shutdown "$DEVICE" || true' EXIT
xcrun simctl bootstatus "$DEVICE" -b
xcrun simctl install "$DEVICE" "$APP_PATH"
xcrun simctl launch "$DEVICE" com.personal.hangangpark -FlowReplay
for attempt in {1..45}; do
    if grep -qE 'GET /parkinglot/predict.*source=demo.*day=2026-06-27.* 200 OK' "$2"; then
        sleep 2
        xcrun simctl io "$DEVICE" screenshot "$3"
        exit 0
    fi
    sleep 1
done
cat "$2"
exit 1
