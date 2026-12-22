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

# 全新安裝，放入一筆 4–5 分鐘後開始、「開始時」提醒的行程，以及一則先關著的「離開公司」提醒（格式跟 App 自己存的檔案相同）
xcrun simctl uninstall "$UDID" app.acaciaeveryday || true
xcrun simctl install "$UDID" "$OUT/build/Build/Products/Debug-iphonesimulator/App.app"
STATE="$(xcrun simctl get_app_container "$UDID" app.acaciaeveryday data)/Library/acacia/state"
mkdir -p "$STATE"
python3 - "$STATE/acacia-next.json" <<'PY'
import datetime, json, sys
start = datetime.datetime.now() + datetime.timedelta(minutes=5)
end = start + datetime.timedelta(minutes=30)
event = {"id": "ci-event", "title": "看牙醫", "dateISO": f"{start:%Y-%m-%d}", "endDateISO": f"{end:%Y-%m-%d}", "start": f"{start:%H:%M}", "end": f"{end:%H:%M}", "note": "", "remindMinutes": 0}
reminder = {"id": "ci-office", "place": "公司", "lat": 25.033, "lng": 121.5654, "radius": 100, "trigger": "leave", "days": "every", "customDays": [], "start": "", "end": "", "items": ["錢包", "鑰匙"], "enabled": False}
json.dump(json.dumps({"state": {"events": [event], "reminders": [reminder]}, "version": 2}), open(sys.argv[1], "w"))
PY

UI=AppUITests/AppFlowTests
FAILED=0
# 一項失敗仍繼續跑其他項目，一次看到全部問題；最後只要有失敗就回報失敗
run() {
  local name="$1"
  shift
  "${XC[@]}" -resultBundlePath "$OUT/$name.xcresult" "$@" test-without-building || {
    echo "::error::$name 測試失敗"
    FAILED=1
    xcrun xcresulttool get test-results summary --path "$OUT/$name.xcresult" || true
    xcrun simctl spawn "$UDID" log show --last 15m --style compact --predicate 'subsystem == "app.acaciaeveryday"' || true
  }
}
run ui -only-testing:$UI/testConsentPersistenceAndReminderWhenClosed
# 延後的通知 10 分鐘後就會跳出，要在地點測試之前檢查
TEST_RUNNER_EXPECT_SNOOZED=1 run unit -only-testing:AppTests
run places -only-testing:$UI/testLeavingPlaceWhenClosed
[ "$FAILED" = 0 ] || exit 1
echo "iOS 測試全部通過"
