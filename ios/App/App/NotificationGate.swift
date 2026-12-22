import Capacitor
import os
import UserNotifications

/// 接收所有通知的點按與顯示。
/// Apple 要求在 App 啟動完成之前就接上；Capacitor 要等主畫面載入才會接，App 關著時按「10 分鐘後再提醒」可能漏掉，
/// 所以由這裡先接（capacitor.config.ts 的 ios.handleApplicationNotifications 設為 false）：
/// - 延後：直接在原生端重新排程，不用等網頁載入
/// - 其他動作：轉給 Capacitor 外掛；畫面還沒載入時先留著，載入後補送
final class NotificationGate: NSObject, UNUserNotificationCenterDelegate {
    static let shared = NotificationGate()

    /// 按鈕代碼與編號範圍跟 src/native/notifications.ts 一致
    static let actionId = "acacia-snooze-10"
    static let interval: TimeInterval = 10 * 60
    static let idBase = 1 << 30

    private static let log = Logger(subsystem: "app.acaciaeveryday", category: "notification")
    private var router: NotificationRouter?
    private var waiting: [UNNotificationResponse] = []

    /// 在 application(_:didFinishLaunchingWithOptions:) 呼叫
    func start() {
        UNUserNotificationCenter.current().delegate = self
    }

    /// 主畫面與外掛載入後呼叫
    func connect(_ router: NotificationRouter) {
        self.router = router
        let responses = waiting
        waiting = []
        responses.forEach { router.localNotificationHandler?.didReceive(response: $0) }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler(router?.localNotificationHandler?.willPresent(notification: notification) ?? [.banner, .list, .sound])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        Self.log.notice("收到通知動作：\(response.actionIdentifier, privacy: .public)")
        guard response.actionIdentifier == Self.actionId else {
            if let router {
                router.localNotificationHandler?.didReceive(response: response)
            } else {
                waiting.append(response)
            }
            completionHandler()
            return
        }
        // 排好之後才回報完成，系統不會在中途把 App 暫停
        center.add(Self.snoozedRequest(from: response.notification.request)) { error in
            if let error {
                Self.log.error("延後提醒失敗：\(error.localizedDescription, privacy: .public)")
            } else {
                Self.log.notice("已排定延後提醒")
            }
            DispatchQueue.main.async(execute: completionHandler)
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
