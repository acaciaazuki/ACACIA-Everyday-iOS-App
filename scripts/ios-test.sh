#!/bin/bash
# 在 iPhone 模擬器上編譯並測試 App（需要 macOS 與 Xcode；先執行 npm run ios:sync）。
# 用法：scripts/ios-test.sh [輸出資料夾]；截圖與測試結果放在輸出資料夾。
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-ios/App/output}"
rm -rf "$OUT"
mkdir -p "$OUT"

UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
phones = [(tuple(map(int, re.findall(r"\d+", rt.rsplit(".", 1)[1]))), d["udid"]) for rt, ds in json.load(sys.stdin)["devices"].items() if "iOS" in rt for d in ds if re.fullmatch(r"iPhone \d+( Pro)?", d["name"])]
print(max(phones)[1])')
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b >/dev/null

XC=(xcodebuild -project ios/App/App.xcodeproj -scheme App -destination "id=$UDID" -derivedDataPath "$OUT/build" CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- -quiet)
"${XC[@]}" build-for-testing

# 全新安裝，放入一筆 4–5 分鐘後開始、「開始時」提醒的行程（格式跟 App 自己存的檔案相同）
xcrun simctl uninstall "$UDID" app.acaciaeveryday || true
xcrun simctl install "$UDID" "$OUT/build/Build/Products/Debug-iphonesimulator/App.app"
STATE="$(xcrun simctl get_app_container "$UDID" app.acaciaeveryday data)/Library/acacia/state"
mkdir -p "$STATE"
python3 - "$STATE/acacia-next.json" <<'PY'
import datetime, json, sys
start = datetime.datetime.now() + datetime.timedelta(minutes=5)
end = start + datetime.timedelta(minutes=30)
event = {"id": "ci-event", "title": "看牙醫", "dateISO": f"{start:%Y-%m-%d}", "endDateISO": f"{end:%Y-%m-%d}", "start": f"{start:%H:%M}", "end": f"{end:%H:%M}", "note": "", "remindMinutes": 0}
json.dump(json.dumps({"state": {"events": [event]}, "version": 2}), open(sys.argv[1], "w"))
PY

"${XC[@]}" -resultBundlePath "$OUT/ui.xcresult" -only-testing:AppUITests test-without-building
TEST_RUNNER_EXPECT_SNOOZED=1 "${XC[@]}" -resultBundlePath "$OUT/unit.xcresult" -only-testing:AppTests test-without-building
echo "iOS 測試全部通過"
