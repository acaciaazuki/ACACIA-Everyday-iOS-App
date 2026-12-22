import UserNotifications
import XCTest
@testable import App

final class SnoozeTests: XCTestCase {
    private func request(id: String, extra: [String: Any]) -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = "行程提醒"
        content.body = "10 分鐘後開始：看牙醫（09:00）"
        content.categoryIdentifier = "acacia-event"
        content.userInfo = ["cap_extra": extra]
        return UNNotificationRequest(identifier: id, content: content, trigger: nil)
    }

    func testSnoozeReplacesCountdownTextAndWaitsTenMinutes() throws {
        let snoozed = SnoozeNotificationHandler.snoozedRequest(from: request(id: "42", extra: ["eventId": "e1", "snoozeBody": "看牙醫 · 09:00"]))
        XCTAssertEqual(snoozed.content.body, "看牙醫 · 09:00")
        XCTAssertEqual(snoozed.content.title, "行程提醒")
        XCTAssertEqual(snoozed.content.categoryIdentifier, "acacia-event")
        XCTAssertEqual(try XCTUnwrap(snoozed.trigger as? UNTimeIntervalNotificationTrigger).timeInterval, 600)
        XCTAssertEqual(snoozed.identifier, "\((1 << 30) + 42)")
    }

    func testSnoozingAgainKeepsTheSameIdentifier() {
        let id = "\((1 << 30) + 42)"
        XCTAssertEqual(SnoozeNotificationHandler.snoozedRequest(from: request(id: id, extra: [:])).identifier, id)
    }

    /// 行程通知用的類型與延後按鈕真的登記在系統裡（介面測試時已經同意條款、開啟過 App）
    func testSnoozeActionIsRegistered() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["EXPECT_SNOOZED"] == "1", "只在介面測試之後檢查")
        let categories = await UNUserNotificationCenter.current().notificationCategories()
        let actions = categories.first { $0.identifier == "acacia-event" }?.actions ?? []
        XCTAssertEqual(actions.map(\.identifier), [SnoozeNotificationHandler.actionId])
    }

    /// 在 AppUITests 按過「10 分鐘後再提醒」之後執行（CI 會設定環境變數），確認系統真的排了延後的通知
    func testSnoozedNotificationIsPending() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["EXPECT_SNOOZED"] == "1", "只在介面測試之後檢查")
        let pending = await UNUserNotificationCenter.current().pendingNotificationRequests()
        let snoozed = pending.filter { (Int($0.identifier) ?? 0) >= 1 << 30 }
        XCTAssertEqual(snoozed.count, 1)
        XCTAssertEqual(snoozed.first?.content.body.contains("看牙醫 · "), true)
    }
}
