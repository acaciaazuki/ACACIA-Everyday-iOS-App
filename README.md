# ACACIA Everyday — iOS App 轉型與上架開發規劃書

本文件旨在規劃如何將現有的 **ACACIA Everyday** 網頁版專案（單頁式 Web 應用 `index.html`），重構並封裝為符合 Apple App Store 審核標準、具備高度原生系統整合，並專為 **ADHD（注意力不足過動症）友善設計**的 iOS 個人生活管家應用程式。

---

## 1. 產品定位與核心痛點解決 (Product Vision)

針對 ADHD 在**時間盲（Time Blindness）、工作記憶負荷、執行功能啟動困難**上的使用特性，將現有網頁版的五大核心模組升級為具備系統級主動提醒能力的 iOS 原生體驗：

1. **今天時間軸 & 用藥行程**：降低時間流逝無感，提供強提醒、週期性服藥/回診排程與即時倒數。
2. **稍後辦（無痛閃記）**：降低記錄門檻，透過桌面小工具與快捷指令實現「3 秒內清空大腦」。
3. **最愛地點管家（整合 Google Places API）**：解決收藏太多容易遺忘的問題，結合地理圍欄（Geofencing）與外部 App 一鍵分享收藏。
4. **每月 10 日結算記帳本**：針對 `10號～次月9號` 週期與自訂分類（食衣住行育樂、股票、貸款、其他）提供資料防遺失保護。

---

## 2. 核心架構與技術選型 (Architecture & Tech Stack)

考量現有專案核心邏輯皆集中於單一網頁架構（`index.html`），為了兼顧**開發效率**、**維護成本**與**深度 iOS 原生能力**，建議採用混合式開發框架：

* **首選方案：Capacitor (by Ionic) + 原生 Swift 擴充模組**
  * **優勢**：現代化 Web-to-Native 橋接工具，能直接包裹現有的 HTML/CSS/JS 核心邏輯，同時允許在 Xcode 中以 Swift 撰寫 WidgetKit、Live Activities 與 Share Extension 等進階原生功能。
* **開發環境需求**：
  * macOS 作業系統（建議最新穩定版）
  * Xcode（最新正式版，符合 Apple SDK 最低提交要求）
  * Node.js & npm / pnpm
  * CocoaPods 或 Swift Package Manager (SPM)

---

## 3. 客製化 iOS 原生功能規格 (Custom Native Features)

為突破 Apple App Store 審核指南 **Guideline 4.2 (Minimum Functionality)** 針對純網頁套殼（Web Wrapper）的限制，本專案將實作以下具備深度系統價值的原生功能：

### A. ADHD 友善提醒與時間感知系統 (Time & Focus Management)
1. **時效性本地推播與互動操作 (`@capacitor/local-notifications`)**：
   * 支援 **Time Sensitive（時效性通知）**，確保重要服藥、回診或高優先級行程能穿透一般專注模式。
   * 通知橫幅內建互動按鈕（Action Buttons）：支援直接在鎖定畫面點擊「**已完成打卡**」或「**延後 10 分鐘再叫我**」，無需解鎖進入 App 避免被其他通知分心。
2. **鎖定畫面即時動態與動態島 (Live Activities & Dynamic Island)** *(Swift 原生擴充)*：
   * 將「今天時間軸」的目前進行中行程或下一個重要倒數事項推送至鎖定畫面與動態島，提供視覺化剩餘時間進度條（例如：「距離下午回診還有 25 分鐘」），解決時間盲問題。
3. **主畫面小工具與快速閃記 (WidgetKit & App Intents)** *(Swift 原生擴充)*：
   * **中型資訊 Widget**：直接於 iPhone 桌面顯示「今日剩餘自由時間（如：還有 6h 空檔）」、下一筆行程與前 3 筆待辦事項。
   * **一鍵閃記入口**：點擊 Widget 上的「+」按鈕直接喚起 App 並自動聚焦於「稍後辦」或「記帳」輸入框，防止工作記憶中斷。
4. **多巴胺正向觸覺回饋 (`@capacitor/haptics`)**：
   * 保留網頁版原有的自訂色盤與「做得好！」鼓勵機制，並在勾選完成任務、儲存地點或完成記帳時，觸發 Taptic Engine 清脆震動回饋，強化大腦完成感。

### B. 用藥週期日曆與系統行事曆連動 (Medication & Schedule Calendar)
1. **週期性批次排程擴充**：
   * 在現有「月曆多選批次新增」基礎上，增加「固定間隔規則」（例如：每 28 天回診領慢箋、每週固定服藥/治療時段）一鍵批次生成。
2. **iOS 系統行事曆雙向同步 (EventKit)**：
   * 取得用戶授權後，可將標記為「重要/醫療」的行程同步寫入 iOS 內建行事曆，讓用戶能直接透過 Siri 語音查詢當日安排。

### C. 最愛地點收藏與 Google Maps API 原生升級 (Location & Places)
1. **API 金鑰安全防護 (`@capacitor-community/secure-storage` / iOS Keychain)**：
   * 將原本儲存在 `localStorage`（`bb3_gmap_key`）的 Google Maps API 金鑰遷移至 **iOS Keychain** 安全儲存區，避免系統清理快取時遺失；由開發者內建金鑰，於 Google Cloud Console 設定 **iOS Bundle ID 應用程式限制**防止盜用。
2. **原生導航App喚起與地理圍欄路過提醒 (`@capacitor/geolocation` + Geofencing)**：
   * 點擊地點導航時，優先偵測並透過 `comgooglemaps://` URL Scheme 直接喚起 Google Maps App 原生導航，未安裝則無縫退回 Apple Maps。
   * **周邊口袋名單主動提醒**：針對收藏的「餐廳、甜點、診所、便利商店」，可開啟地理圍欄提醒——當用戶經過已收藏地點 300 公尺內且該店家目前營業中時，發送溫柔推播提醒，解決「收藏太多忘記去」的痛點。
3. **跨 App 分享直接收藏 (iOS Share Extension)** *(Swift 原生擴充)*：
   * 在 Google Maps、Instagram 或 Safari 看到想去的店家時，點擊系統「分享 → 存到 ACACIA」，自動帶入店名與連結並觸發 `Places API (New)` 自動抓取營業/公休時間、電話與分類歸檔。

### D. 每月 10 日結算記帳本的資料安全與無痛自動化 (Finance & Ledger)
1. **本地持久化資料庫升級 (`@capacitor-community/sqlite` + `@capacitor/filesystem`)**：
   * **解決資料遺失風險**：iOS WKWebView 在手機空間不足時會自動清除 `localStorage`，導致累積的「10號～次月9號記帳紀錄」與分類設定消失。須將核心資料遷移至原生 SQLite 或本地 JSON 檔案儲存。
   * **iCloud Drive / 系統分享備份 (`@capacitor/share`)**：支援一鍵匯出完整 JSON/CSV 備份檔至 iCloud Drive 或檔案 App，並支援隨時還原。
2. **iOS 捷徑 (Shortcuts) 刷卡自動記帳**：
   * 註冊自訂 URL Scheme（如 `acacia://quick-expense`），讓用戶可搭配 iOS「自動化捷徑」（例如：每次 Apple Pay 交易完成後自動彈出 ACACIA 快速記帳畫面），大幅降低事後補記帳的執行阻力。
3. **生物辨識隱私鎖 (`capacitor-native-biometric`)**：
   * 針對包含「股票、貸款」的記帳分頁與個人醫療診所地點收藏，提供選配的 **Face ID / Touch ID** 驗證鎖定。

### E. 介面與互動原生化 (Native UI/UX Polish)
1. **Safe Area 完整適配**：CSS 全面導入 `env(safe-area-inset-top)` 與 `env(safe-area-inset-bottom)`，完美避開 iPhone 動態島（Dynamic Island）、瀏海與底部 Home 指示條。
2. **消除網頁操作感**：UI 控制項設定 `user-select: none` 防止誤觸反白；鎖定頁面縮放（`user-scalable=no`）並設定與 App 主題一致的原生 WebView 背景底色，消除上下彈性捲動露白。

---

## 4. 安全性與隱私合規 (Security & Privacy Compliance)

參考現有專案的 `SECURITY.md` 規範，在轉為 iOS App 時需滿足以下 Apple 審核合規要求：

1. **App Transport Security (ATS)**：確保 App 內所有外部連線（包含 Google Places API 請求）皆強制使用 `HTTPS` 加密協定。
2. **隱私權清單檔 (`PrivacyInfo.xcprivacy`)**：
   * 明確宣告所使用之受規範 API 原因（例如：`NSPrivacyAccessedAPICategoryUserDefaults` 與檔案系統時間戳記 API）。
3. **權限請求用途說明 (`Info.plist`)**：
   * 所有權限提示視窗皆須提供清晰、友善的繁體中文說明：
     * `NSLocationWhenInUseUsageDescription` / `NSLocationAlwaysAndWhenInUseUsageDescription`：「用於計算您與收藏地點的距離，並在您經過感興趣的店家附近時發送提醒。」
     * `NSCalendarsUsageDescription`：「用於將您的重要行程與服藥回診排程同步至系統日曆。」
     * `NSFaceIDUsageDescription`：「用於保護您的個人記帳紀錄與私密地點收藏。」
4. **App Store 隱私權標籤 (App Privacy Nutrition Labels)**：
   * 因所有個人行程、記帳與地點資料皆儲存於用戶本地裝置（且 Google Maps API 僅由裝置端直接請求、不經過開發者中轉伺服器），於 App Store Connect 可誠實標示為「**不收集資料 (Data Not Collected)**」，大幅提升審核通過率與用戶信任度。

---

## 5. 專案目錄結構規劃 (Proposed Directory Structure)

```text
ACACIA_Everyday/
├── www/                        # 網頁核心資源目錄 (Web Assets)
│   ├── index.html              # 主程式介面 (適配 Safe Area 與 Capacitor 事件橋接)
│   ├── css/                    # 抽離樣式表與動態主題色盤變數
│   ├── js/                     # 模組化邏輯 (storage-adapter.js, gmap-service.js 等)
│   └── assets/                 # 本機圖示、字體與音效資源 (完全離線可用)
├── ios/                        # Capacitor 生成的 Xcode 原生專案
│   └── App/
│       ├── App.xcworkspace     # Xcode 開發入口
│       ├── App/
│       │   ├── Info.plist      # iOS 權限說明與 URL Scheme 設定
│       │   └── PrivacyInfo.xcprivacy # Apple 隱私清單
│       ├── AcaciaWidget/       # (Swift) 主畫面 Widget 與 Live Activities 擴充
│       └── AcaciaShareExt/     # (Swift) 跨 App 分享收藏地點擴充
├── capacitor.config.json       # Capacitor 核心設定檔 (App ID, App 名稱, 外掛配置)
├── package.json                # Node.js 依賴與打包腳本
├── SECURITY.md                 # 安全政策文件
└── README.md                   # 本專案規格與開發規劃書
```

---

## 6. 開發與上架路線圖 (Development & Release Roadmap)

### 第一階段：環境建置與基礎封裝 (Week 1)
* [ ] 註冊 **Apple Developer Program** 帳號（年費 $99 美元）。
* [ ] 初始化 Node.js 專案並安裝 `@capacitor/core`、`@capacitor/cli` 與 `@capacitor/ios`。
* [ ] 將現有 `index.html` 移入 `www/` 目錄，檢查並確保所有字體、圖示與腳本皆可在離線狀態下正常載入。
* [ ] 執行 `npx cap add ios` 並於 Xcode 模擬器中成功啟動。

### 第二階段：資料層升級與核心原生外掛整合 (Week 2)
* [ ] 重構資料儲存層：將 `localStorage` 遷移至原生本地檔案/SQLite 持久化儲存，並將 Google Maps API Key 轉存至 iOS Keychain。
* [ ] 調整 CSS Safe Area 與狀態列（Status Bar）深淺色自動切換。
* [ ] 整合 `@capacitor/local-notifications`（支援延後提醒與時效性通知）、`@capacitor/haptics`（觸覺回饋）與 `@capacitor/share`（JSON 備份匯出）。
* [ ] 設計符合規範的 App Icon（1024x1024 px，無透明通道）與啟動畫面（Splash Screen）。

### 第三階段：ADHD 進階原生擴充開發 (Week 3)
* [ ] 實作地理圍欄（Geofencing）周邊收藏地點提醒與原生 Google Maps App 導航跳轉。
* [ ] 開發 Swift 原生擴充套件：**主畫面 Widget 小工具**（顯示今日剩餘空檔與待辦）與 **Share Extension**（外部 App 分享收藏地點）。
* [ ] 註冊 `acacia://` URL Scheme 以支援 iOS「捷徑」自動化快速記帳。

### 第四階段：實機測試與 App Store 送審上架 (Week 4)
* [ ] 使用實體 iPhone 進行完整測試（離線操作、背景通知觸發、地理圍欄精準度、資料備份還原）。
* [ ] 建立靜態隱私權政策網頁（Privacy Policy URL，可託管於 GitHub Pages）。
* [ ] 透過 Xcode Archive 上傳至 App Store Connect 並開啟 **TestFlight** 進行內部實測。
* [ ] 製作各尺寸 iPhone 螢幕截圖（6.9 吋、6.5 吋），填寫審核備註（重點說明本 App 專為日常時間管理、週期提醒與本地個人記帳設計，並深度整合通知、Widget 與系統地圖功能），提交正式審核。

---

## 7. 常用開發指令速查 (Quick Start Commands)

```bash
# 1. 安裝依賴套件
npm install

# 2. 將 www/ 網頁內容與外掛同步至 iOS 原生專案
npx cap sync ios

# 3. 開啟 Xcode 進行編譯、原生擴充開發與實機測試
npx cap open ios
```
