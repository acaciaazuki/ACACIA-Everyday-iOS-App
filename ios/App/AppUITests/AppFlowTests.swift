import XCTest

/// 在模擬器上走一次真正的使用流程。執行前由 scripts/ios-test.sh 放入一筆幾分鐘後開始、有設提醒的行程「看牙醫」。
final class AppFlowTests: XCTestCase {
    private let app = XCUIApplication()
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() {
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(zh-Hant-TW)", "-AppleLocale", "zh_TW"]
    }

    private func element(_ text: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    private func shot(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func tap(_ target: XCUIElement, timeout: TimeInterval = 30) {
        XCTAssertTrue(target.waitForExistence(timeout: timeout), "找不到 \(target)")
        target.tap()
    }

    func testConsentPersistenceAndReminderWhenClosed() {
        app.launch()
        let agree = app.webViews.buttons["同意並開始使用"]
        XCTAssertTrue(agree.waitForExistence(timeout: 90))
        shot("1-同意畫面")
        agree.tap()
        XCTAssertTrue(element("看牙醫").waitForExistence(timeout: 30), "今天頁應該顯示存在 App 檔案裡的行程")
        shot("2-今天")

        for (name, label) in [("3-行事曆", "行事曆"), ("4-緩緩", "緩緩"), ("5-生活", "生活")] {
            tap(app.webViews.links[label])
            sleep(2)
            shot(name)
        }

        tap(element("防遺漏提醒"))
        tap(app.webViews.buttons["開啟通知"])
        let allow = springboard.alerts.buttons.matching(NSPredicate(format: "label IN %@", ["Allow", "允許"])).firstMatch
        tap(allow)
        XCTAssertTrue(element("系統通知已開啟").waitForExistence(timeout: 15))
        shot("6-通知已開啟")
        sleep(2)

        // 重新打開：同意紀錄與資料都還在
        app.terminate()
        app.launch()
        XCTAssertTrue(element("看牙醫").waitForExistence(timeout: 60))
        XCTAssertFalse(agree.exists)

        // 完全關掉 App，時間到仍然會跳通知，而且可以直接延後
        app.terminate()
        let banner = springboard.otherElements["NotificationShortLookView"].firstMatch
        XCTAssertTrue(banner.waitForExistence(timeout: 420), "App 關掉後沒有收到行程提醒")
        shot("7-關掉App也收到提醒")
        banner.press(forDuration: 1.5)
        let snooze = springboard.buttons["10 分鐘後再提醒"].firstMatch
        XCTAssertTrue(snooze.waitForExistence(timeout: 10))
        shot("8-延後按鈕")
        snooze.tap()
        sleep(3)
        XCTAssertNotEqual(app.state, .runningForeground, "延後不應該打開 App")
    }
}
