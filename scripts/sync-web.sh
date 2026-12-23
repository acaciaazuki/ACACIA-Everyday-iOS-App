#!/bin/bash
# 把網頁版 AcaciaEveryDay 的更新帶進 iOS App（保留這裡的 iOS 修改，三方合併）。
# 用法：npm run web:sync。工作目錄要先是乾淨的；有衝突時檔案裡會留下 <<<<<<< 標記，解決後再提交。
set -euo pipefail
cd "$(dirname "$0")/.."
SOURCE="https://github.com/acaciaazuki/AcaciaEveryDay"
[ -z "$(git status --porcelain)" ] || { echo "還有沒提交的修改，請先提交再同步。"; exit 1; }

OLD=$(cat UPSTREAM_COMMIT)
git fetch --quiet --no-tags "$SOURCE" main
NEW=$(git rev-parse FETCH_HEAD)
[ "$OLD" != "$NEW" ] || { echo "已經是最新的網頁版（${OLD:0:7}）。"; exit 0; }

echo "網頁版 ${OLD:0:7} → ${NEW:0:7}："
git log --oneline --no-merges "$OLD..$NEW"
echo "$NEW" > UPSTREAM_COMMIT
git add UPSTREAM_COMMIT
# 說明文件、CI 與授權清單各自維護；授權清單由 npm run licenses 重新產生
if git diff --binary "$OLD" "$NEW" -- . ':!README.md' ':!CLAUDE.md' ':!.github' ':!.agents' ':!.claude' ':!src/licenses' | git apply --3way --index --allow-empty; then
  echo "合併完成。接著執行：npm install && npm run licenses && npm test && npm run ios:sync"
else
  echo "有衝突，請看 git status 列出的檔案。"
  exit 1
fi
