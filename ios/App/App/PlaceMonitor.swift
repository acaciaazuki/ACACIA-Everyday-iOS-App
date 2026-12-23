import CoreLocation
import UIKit
import UserNotifications

/// 一條防遺漏提醒。由 src/native/places.ts 算好後整批傳來，文字已經是使用者的語言。
struct PlaceRule: Codable, Equatable {
    let id: String
    let lat: Double
    let lng: Double
    let radius: Double
    /// "arrive" 或 "leave"
    let trigger: String
    /// 生效的星期，0 是星期日
    let days: [Int]
    /// 當天第幾分鐘；沒填代表那一邊不限制
    let start: Int?
    let end: Int?
    /// 跟 App 開著時由網頁端發的通知同一個編號，不會出現兩則
    let notificationId: Int
    let tag: String
    let title: String
    let body: String

    /// 同一個地點、同樣範圍的提醒共用一個監測區域
    var regionId: String { "\(PlaceMonitor.regionPrefix)\(lat),\(lng),\(radius)" }

    /// 星期與時段是否符合。規則跟 src/core/reminders.ts 的 isDayActive、isTimeActive 相同
    func isActive(at date: Date, calendar: Calendar = .current) -> Bool {
        let c = calendar.dateComponents([.weekday, .hour, .minute], from: date)
        guard let weekday = c.weekday, let hour = c.hour, let minute = c.minute, days.contains(weekday - 1) else { return false }
        let now = hour * 60 + minute
        switch (start, end) {
        case (nil, nil): return true
        case let (s?, nil): return now >= s
        case let (nil, e?): return now <= e
        case let (s?, e?): return s <= e ? now >= s && now <= e : now >= s || now <= e
        }
    }
}

/// 每條提醒最近一次觸發。只留最後一次，不累積歷史
struct PlaceAlert: Codable, Equatable {
    let at: Date
    let kind: String
    /// App 裡的提醒卡片是否已經顯示過
    var shown: Bool
}

/// App 關著也能在到達、離開地點時提醒。
/// 進出由 iOS 判斷（區域監測），App 沒在執行時系統會在背景短暫叫醒它，這裡只檢查星期、時段後發通知，不載入網頁。
final class PlaceMonitor: NSObject, CLLocationManagerDelegate {
    static let shared = PlaceMonitor()
    static let regionPrefix = "acacia:"
    /// iOS 規定每個 App 最多同時監測 20 個區域
    static let maxRegions = 20
    /// 跟 src/core/reminders.ts 的 COOLDOWN_MS 相同
    static let cooldown: TimeInterval = 10 * 60
    /// 打開 App 時，多久以內的提醒還要顯示卡片
    static let recent: TimeInterval = 2 * 60 * 60

    private static let rulesKey = "acacia-place-rules"
    private static let alertsKey = "acacia-place-alerts"
    private static let askedKey = "acacia-asked-always"

    var onStateChange: (() -> Void)?
    private let manager = CLLocationManager()
    private let defaults = UserDefaults.standard
    private var askAlwaysNext = false

    /// 要在 App 啟動時馬上呼叫：系統為了進出事件叫醒 App 時，才收得到那次事件
    func start() {
        manager.delegate = self
        NotificationCenter.default.addObserver(self, selector: #selector(refresh), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// 背景偵測的條件都滿足：位置「永遠」、精確位置、背景 App 重新整理
    var isOn: Bool {
        manager.authorizationStatus == .authorizedAlways
            && manager.accuracyAuthorization == .fullAccuracy
            && UIApplication.shared.backgroundRefreshStatus == .available
            && CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self)
    }

    // MARK: - 給網頁端呼叫

    func sync(_ rules: [PlaceRule]) {
        save(rules, Self.rulesKey)
        let live = Set(rules.map(\.id))
        save(alerts.filter { live.contains($0.key) }, Self.alertsKey)
        applyRegions()
    }

    /// iOS 只會問一次「永遠」；問過之後只能到系統設定改
    func requestAlways() {
        switch manager.authorizationStatus {
        case .notDetermined:
            askAlwaysNext = true
            manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse where !defaults.bool(forKey: Self.askedKey):
            askAlways()
        default:
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        }
    }

    /// App 開著時網頁端也偵測到同一次進出：還沒通知過才回傳 true
    func claim(_ id: String, kind: String, now: Date = Date()) -> Bool {
        var all = alerts
        let fresh = Self.cooledDown(all[id], now: now)
        all[id] = PlaceAlert(at: fresh ? now : all[id]?.at ?? now, kind: kind, shown: true)
        save(all, Self.alertsKey)
        return fresh
    }

    /// 取出 App 關著時發過、還沒在畫面上顯示的提醒（每次只會取出一次）
    func takeAlerts(now: Date = Date()) -> [(id: String, kind: String)] {
        let all = alerts
        save(all.mapValues { PlaceAlert(at: $0.at, kind: $0.kind, shown: true) }, Self.alertsKey)
        return all.filter { !$0.value.shown && now.timeIntervalSince($0.value.at) < Self.recent }
            .sorted { $0.value.at < $1.value.at }
            .map { (id: $0.key, kind: $0.value.kind) }
    }

    // MARK: - 判斷

    static func cooledDown(_ last: PlaceAlert?, now: Date) -> Bool {
        guard let last else { return true }
        // 使用者把時鐘往回調時不要一直卡在冷卻中
        return abs(now.timeIntervalSince(last.at)) >= cooldown
    }

    static func due(_ rules: [PlaceRule], regionId: String, kind: String, alerts: [String: PlaceAlert], now: Date, calendar: Calendar = .current) -> [PlaceRule] {
        rules.filter { $0.regionId == regionId && $0.trigger == kind && $0.isActive(at: now, calendar: calendar) && cooledDown(alerts[$0.id], now: now) }
    }

    /// 要監測的區域：相同的合併，依清單順序最多 20 個
    static func regions(for rules: [PlaceRule]) -> [String: CLCircularRegion] {
        var out: [String: CLCircularRegion] = [:]
        for rule in rules where out[rule.regionId] == nil && out.count < maxRegions {
            let center = CLLocationCoordinate2D(latitude: rule.lat, longitude: rule.lng)
            guard CLLocationCoordinate2DIsValid(center) else { continue }
            out[rule.regionId] = CLCircularRegion(center: center, radius: rule.radius, identifier: rule.regionId)
        }
        return out
    }

    static func request(for rule: PlaceRule) -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = rule.title
        content.body = rule.body
        content.sound = .default
        content.userInfo = ["cap_extra": ["tag": rule.tag]]
        return UNNotificationRequest(identifier: "\(rule.notificationId)", content: content, trigger: nil)
    }

    // MARK: - CLLocationManagerDelegate

    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) { crossed(region, "arrive") }
    func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) { crossed(region, "leave") }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if askAlwaysNext, manager.authorizationStatus != .notDetermined {
            askAlwaysNext = false
            if manager.authorizationStatus == .authorizedWhenInUse { askAlways() }
        }
        refresh()
    }

    func locationManager(_ manager: CLLocationManager, monitoringDidFailFor region: CLRegion?, withError error: Error) {
        print("地點監測失敗：\(error.localizedDescription)")
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}

    // MARK: - 內部

    private func crossed(_ region: CLRegion, _ kind: String) {
        guard isOn else { return }
        let now = Date()
        var all = alerts
        let rules = Self.due(self.rules, regionId: region.identifier, kind: kind, alerts: all, now: now)
        guard !rules.isEmpty else { return }
        for rule in rules { all[rule.id] = PlaceAlert(at: now, kind: kind, shown: false) }
        save(all, Self.alertsKey)
        for rule in rules {
            let task = UIApplication.shared.beginBackgroundTask(withName: "acacia-place")
            UNUserNotificationCenter.current().add(Self.request(for: rule)) { error in
                if let error { print("發送地點提醒失敗：\(error.localizedDescription)") }
                DispatchQueue.main.async { UIApplication.shared.endBackgroundTask(task) }
            }
        }
    }

    private func askAlways() {
        defaults.set(true, forKey: Self.askedKey)
        manager.requestAlwaysAuthorization()
    }

    @objc private func refresh() {
        applyRegions()
        onStateChange?()
    }

    /// 只增減有變動的區域：沒變的重新登記會讓系統忘記目前在裡面還是外面
    private func applyRegions() {
        let wanted = isOn ? Self.regions(for: rules) : [:]
        let current = manager.monitoredRegions.filter { $0.identifier.hasPrefix(Self.regionPrefix) }
        for region in current where wanted[region.identifier] == nil { manager.stopMonitoring(for: region) }
        let known = Set(current.map(\.identifier))
        for (id, region) in wanted where !known.contains(id) { manager.startMonitoring(for: region) }
    }

    private var rules: [PlaceRule] { load(Self.rulesKey) ?? [] }
    private var alerts: [String: PlaceAlert] { load(Self.alertsKey) ?? [:] }

    private func load<T: Decodable>(_ key: String) -> T? {
        defaults.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
    }

    private func save<T: Encodable>(_ value: T, _ key: String) {
        defaults.set(try? JSONEncoder().encode(value), forKey: key)
    }
}
