# 使用者規定（必須遵守）

- 所有給使用者看的文字一律使用**繁體中文（台灣）**，包含：最終回覆、工作過程中每一句說明與進度回報、提問、PR 標題與內文、commit 訊息、程式碼註解與測試名稱。
- 程式碼、指令、檔名、套件名稱、API 名稱等專有名詞可保留原文；用語採台灣慣用詞。

# 專案開發規定

## 這個資料庫是什麼

- ACACIA Everyday 的 iOS App：網頁版（`acaciaazuki/AcaciaEveryDay`）的 React 程式＋Capacitor 原生殼＋`src/native/` 的 iOS 功能。
- `UPSTREAM_COMMIT` 記錄目前帶入的網頁版版本。網頁版更新用 `npm run web:sync` 帶入，不要手動複製檔案。
- 只跟 iOS 有關的程式放在 `src/native/` 與 `ios/`，共用檔案（`src/` 其他部分）盡量少改，同步時才不容易衝突。
- 共用功能（畫面、記帳、行程邏輯）應該先改網頁版，再同步過來。

## 分支與合併

- 一律開分支、發 PR，不直接推送到 `main`；沒有使用者明確指示「請合併」，不得自行合併或開啟自動合併。

## 推送前檢查

- 必須全部通過：`npx tsc -b`、`npm run lint`、`npm test`、`npm run ios:sync`。
- 增減或升級套件時執行 `npm run licenses`；Capacitor 外掛有變動時，`ios/App/CapApp-SPM/Package.swift` 要一起提交。
- 沒有 Mac 時，Swift 與 Xcode 專案的修改以 CI 的「iOS 編譯與模擬器測試」為準。

## 同步修改的範圍

- 介面文字有新增或變更時，6 種語言檔（`src/i18n/locales/`）都要更新；系統權限說明在 `ios/App/App/*.lproj/InfoPlist.strings`，同樣 6 種語言。
- 共用文字提到「瀏覽器」「分頁」而在 App 裡不適用時，在 `src/native/texts.ts` 補上 App 的說法（6 種語言），不改共用語言檔。
- 儲存、通知、定位或對外連線有變更時，檢查六語隱私權政策（`src/pages/privacy/`）、`PRIVACY_VERSION`（`src/core/consent.ts`）與 `PrivacyInfo.xcprivacy`。
- 資料儲存一律透過 `src/adapters/kv/` 與 `src/adapters/consentStorage.ts`；原生功能一律透過 `src/adapters/` 的轉接層接上，畫面不直接呼叫 Capacitor。
- 延後提醒的按鈕代碼與通知編號範圍，在 `src/native/notifications.ts` 與 `ios/App/App/AcaciaViewController.swift` 要一致。
- 防遺漏提醒的規則格式、星期時段判斷與冷卻時間，在 `src/native/places.ts`、`src/core/reminders.ts` 與 `ios/App/App/PlaceMonitor.swift` 要一致。
