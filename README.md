# ACACIA Everyday — iOS App

ADHD 友善的個人生活管家：今天的時間軸、行事曆、緩緩（待辦）、記帳簿、庫存補給、最愛地點、防遺漏提醒與訂閱續費。

這個 App 跟[網頁版](https://acaciaeveryday.pages.dev)（[`AcaciaEveryDay`](https://github.com/acaciaazuki/AcaciaEveryDay)）使用同一份 React 程式，用 [Capacitor](https://capacitorjs.com/) 包成 iOS App，再加上 iOS 原生功能。各功能的詳細說明請看網頁版的 README。

## 目前進度

### 已完成

| 項目 | 說明 |
|---|---|
| 網頁版全部功能 | 帶入 2026-12-21 的版本（見 `UPSTREAM_COMMIT`），六種語言、深色模式、離線可用 |
| 行程提醒 | 預先排進 iOS 通知，**App 完全關掉也會提醒**；通知上可以直接按「10 分鐘後再提醒」，不用打開 App |
| 資料安全 | 資料存成 App 檔案（`Library/acacia/`），不會被系統當成網頁快取清掉，並跟著 iPhone 的 iCloud 備份 |
| 匯出 | JSON 備份、CSV 帳目、`.ics` 行事曆改用 iOS 分享面板，可存到 iCloud 雲碟或「檔案」 |
| 觸覺回饋 | 完成待辦、購物打勾時震動 |
| 版面 | 避開動態島、瀏海與底部指示條；狀態列跟著深淺色主題 |
| 防遺漏提醒 | 位置權限設為「永遠」後，**App 關掉也會在到達、離開地點時提醒**；星期、時段照樣有效，最多同時偵測 20 個地點 |
| 定位 | 最愛地點依距離排序，只在裝置上計算 |
| 上架準備 | App 圖示、啟動畫面、六語權限說明、隱私清單 `PrivacyInfo.xcprivacy` |

### 還不能用

- **地點搜尋：**代理伺服器（Cloudflare Worker）還沒放行 App 的來源，會回 403。請在 Worker 的 `ALLOWED_ORIGINS` 加入 `capacitor://localhost`。設定好之前可以手動填寫地點。
- **Google Drive 同步：**Google 不允許在 App 內嵌網頁登入，需要另外做原生登入。要搬資料時，在網頁版「設定」匯出 JSON，再到 App 匯入。

### 接下來

- [ ] 主畫面小工具（今日空檔、下一個行程、快速新增）
- [ ] 分享到 ACACIA（從 Google 地圖、Safari 收藏地點）
- [ ] `acacia://` 捷徑快速記帳
- [ ] 鎖定畫面即時動態與動態島倒數
- [ ] 記帳頁 Face ID 鎖、寫入系統行事曆、時效性通知
- [ ] 原生 Google 登入與 Drive 同步

### 上架前要由你完成

- [ ] 加入 [Apple Developer Program](https://developer.apple.com/programs/)（年費 99 美元）
- [ ] 在 Xcode 的 Signing & Capabilities 選擇你的 Team
- [ ] 確認 Bundle ID `app.acaciaeveryday`（上架後不能更改）
- [ ] 用實體 iPhone 測試通知、震動與定位
- [ ] App Store Connect：截圖、隱私權政策網址、App 隱私標示

## 在 Mac 上執行

需要最新版 Xcode 與 Node.js 22 以上。App 支援 iOS 16.4 以上。

```bash
npm install
```

```bash
npm run ios:sync
```

```bash
npm run ios:open
```

Xcode 開啟後選擇模擬器或你的 iPhone，按 ▶ 執行。

## 指令

| 指令 | 用途 |
|---|---|
| `npm run dev` | 在瀏覽器預覽畫面（沒有原生功能） |
| `npm test`／`npm run lint` | 單元測試／程式碼檢查 |
| `npm run ios:sync` | 建置並同步到 Xcode 專案 |
| `npm run ios:open` | 用 Xcode 開啟 |
| `npm run ios:test` | 在模擬器上編譯並走一次使用流程（需要 Mac，約 10 分鐘） |
| `npm run ios:icons` | 重新產生 App 圖示與啟動畫面 |
| `npm run web:sync` | 帶入網頁版的最新修改 |

## 跟網頁版同步

`npm run web:sync` 會列出網頁版的新修改並合併進來，保留這裡的 iOS 程式。兩邊改到同一段時會標出衝突，解決後再提交。

## 目錄

```text
src/                 共用程式（來自網頁版）
  adapters/          平台轉接層：儲存、通知、定位、匯出
  native/            iOS 功能：通知排程、定位、分享、震動、狀態列
ios/App/App/         原生專案（NotificationGate.swift：延後提醒；PlaceMonitor.swift：地點提醒；AcaciaViewController.swift：主畫面）
ios/App/AppUITests/  模擬器流程測試
scripts/             圖示、同步、測試腳本
UPSTREAM_COMMIT      目前帶入的網頁版版本
```

## 隱私與授權

- 沒有追蹤、廣告或分析；資料只存在這台裝置。位置只在裝置上計算。
- 地點搜尋啟用後，搜尋文字會經由代理伺服器送到 Google Places。填寫 App Store 隱私標示前，請確認代理伺服器不記錄搜尋內容。
- 授權：AGPL-3.0-or-later，見 `LICENSE` 與 `NOTICE`。
