import Capacitor
import UIKit
import UserNotifications

/// App 的主畫面：載入網頁內容，並補上只能在原生端做的事
/// 1. WebView 底色跟著系統深淺色，載入前不閃白
/// 2. 通知的「10 分鐘後再提醒」直接在背景處理，不用打開 App
/// 3. 接上「App 關著也能在到達、離開地點時提醒」（PlaceMonitor）
class AcaciaViewController: CAPBridgeViewController {
    private var snoozeHandler: SnoozeNotificationHandler?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(BackgroundPlacesPlugin())
        let background = UIColor(named: "LaunchBackground")
        view.backgroundColor = background
        webView?.backgroundColor = background
        webView?.scrollView.backgroundColor = background
        webView?.isOpaque = false

        // 外掛載入時已經登記自己的處理程式，這裡包一層：延後自己處理，其他照樣交給外掛
        if let router = bridge?.notificationRouter, let original = router.localNotificationHandler {
            let handler = SnoozeNotificationHandler(original: original)
            snoozeHandler = handler // router 只持有弱參考，要自己留著
            router.localNotificationHandler = handler
        }
    }
}

/// 攔下「10 分鐘後再提醒」：重新排一則 10 分鐘後的通知。其他動作（點開、關閉）原樣轉給 Capacitor 外掛。
final class SnoozeNotificationHandler: NSObject, NotificationHandlerProtocol {
    /// 按鈕代碼與編號範圍跟 src/native/notifications.ts 一致
    static let actionId = "acacia-snooze-10"
    static let interval: TimeInterval = 10 * 60
    static let idBase = 1 << 30

    private let original: NotificationHandlerProtocol

    init(original: NotificationHandlerProtocol) {
        self.original = original
    }

    func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        original.willPresent(notification: notification)
    }

    func didReceive(response: UNNotificationResponse) {
        guard response.actionIdentifier == Self.actionId else {
            original.didReceive(response: response)
            return
        }
        let task = UIApplication.shared.beginBackgroundTask(withName: "acacia-snooze")
        UNUserNotificationCenter.current().add(Self.snoozedRequest(from: response.notification.request)) { error in
            if let error { print("延後提醒失敗：\(error.localizedDescription)") }
            DispatchQueue.main.async { UIApplication.shared.endBackgroundTask(task) }
        }
    }

    static func snoozedRequest(from request: UNNotificationRequest) -> UNNotificationRequest {
        let content = (request.content.mutableCopy() as? UNMutableNotificationContent) ?? UNMutableNotificationContent()
        // 「10 分鐘後開始」這類倒數文字延後就不對了，改用不含倒數的文字
        if let extra = request.content.userInfo["cap_extra"] as? [AnyHashable: Any], let body = extra["snoozeBody"] as? String {
            content.body = body
        }
        // 編號固定由原本那則算出：再延後一次會取代，不會越積越多
        let id = Int(request.identifier) ?? 0
        let snoozedId = id >= idBase ? id : idBase + id
        return UNNotificationRequest(
            identifier: "\(snoozedId)",
            content: content,
            trigger: UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        )
    }
}
