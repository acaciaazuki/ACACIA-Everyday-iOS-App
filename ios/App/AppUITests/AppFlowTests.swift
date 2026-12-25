import CoreLocation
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

    /// 通知橫幅用文字找：不同 iOS 版本的元素類型與代號不一樣
    private func notification(_ text: String) -> XCUIElement {
        springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    /// 找不到橫幅時，留下通知中心的畫面與元素清單，分辨是沒送出還是沒認出來
    private func recordNotificationCenter() {
        openNotificationCenter()
        record("失敗時的通知中心")
    }

    private func openNotificationCenter() {
        let top = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.005))
        top.press(forDuration: 0.1, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.8)))
        sleep(2)
    }

    private func record(_ name: String) {
        shot(name)
        let tree = XCTAttachment(string: springboard.debugDescription)
        tree.name = "\(name)：元素清單"
        tree.lifetime = .keepAlways
        add(tree)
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
        // 第一次打開先看到歡迎畫面，按「下一步」才進到同意畫面
        let next = app.webViews.buttons["下一步"]
        XCTAssertTrue(next.waitForExistence(timeout: 90), "第一次打開應該先看到歡迎畫面")
        shot("0-歡迎畫面")
        next.tap()
        let agree = app.webViews.buttons["同意並開始使用"]
        XCTAssertTrue(agree.waitForExistence(timeout: 30))
        XCTAssertTrue(element("同意紀錄只存在這台裝置的 App 裡").exists, "同意畫面應該使用 App 的說法")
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
        let banner = notification("看牙醫")
        let received = banner.waitForExistence(timeout: 420)
        if !received { recordNotificationCenter() }
        XCTAssertTrue(received, "App 關掉後沒有收到行程提醒")
        shot("7-關掉App也收到提醒")
        // 展開通知才看得到按鈕：把橫幅往下拉；橫幅已經收起來就到通知中心長按
        let snooze = notification("10 分鐘後再提醒")
        let grip = banner.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        grip.press(forDuration: 0.1, thenDragTo: grip.withOffset(CGVector(dx: 0, dy: 300)))
        if !snooze.waitForExistence(timeout: 5) {
            shot("橫幅往下拉之後")
            openNotificationCenter()
            shot("通知中心")
            if banner.waitForExistence(timeout: 5) { banner.press(forDuration: 2) }
        }
        let expanded = snooze.waitForExistence(timeout: 10)
        if !expanded { record("找不到延後按鈕") }
        XCTAssertTrue(expanded, "展開通知後應該有延後按鈕")
        shot("8-延後按鈕")
        snooze.tap()
        sleep(10) // App 是關著的，等系統在背景叫醒它處理完；測試一結束就會被關掉
        XCTAssertNotEqual(app.state, .runningForeground, "延後不應該打開 App")
    }

    private func move(to latitude: Double) {
        XCUIDevice.shared.location = XCUILocation(location: CLLocation(latitude: latitude, longitude: 121.5654))
    }

    private func allow(_ labels: [String]) {
        tap(springboard.alerts.buttons.matching(NSPredicate(format: "label IN %@", labels)).firstMatch)
    }

    /// 接在上一個測試之後執行：已經同意條款、開啟通知，資料裡有一則關著的「離開公司」提醒
    func testLeavingPlaceWhenClosed() {
        move(to: 25.033)
        app.launch()
        tap(app.webViews.links["生活"], timeout: 60)
        tap(element("防遺漏提醒"))
        tap(app.webViews.switches["啟用提醒：公司"])
        allow(["Allow While Using App", "使用 App 期間允許"])
        let enable = app.webViews.buttons["App 關掉也提醒"]
        XCTAssertTrue(enable.waitForExistence(timeout: 15))
        shot("1-還沒開啟背景提醒")
        enable.tap()
        allow(["Change to Always Allow", "更改為永遠允許"])
        XCTAssertTrue(enable.waitForNonExistence(timeout: 15), "允許「永遠」之後應該顯示已開啟")
        shot("2-背景提醒已開啟")
        sleep(15) // 讓系統先確認人在公司裡

        app.terminate()
        let banner = notification("離開公司")
        for step in 1...24 where !banner.exists {
            move(to: 25.033 + 0.01 * Double(step))
            _ = banner.waitForExistence(timeout: 10)
        }
        let received = banner.exists
        if !received { recordNotificationCenter() }
        XCTAssertTrue(received, "App 關掉後離開地點沒有收到提醒")
        shot("3-關掉App離開地點也收到提醒")
        banner.tap()
        XCTAssertTrue(element("請確認帶齊").waitForExistence(timeout: 60), "點通知應該打開 App 並顯示可以勾選的提醒")
        shot("4-點通知打開提醒")
    }
}
