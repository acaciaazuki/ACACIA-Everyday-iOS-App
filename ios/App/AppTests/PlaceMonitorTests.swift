import CoreLocation
import XCTest
@testable import App

final class PlaceMonitorTests: XCTestCase {
    private var calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Asia/Taipei")!
        return c
    }()

    private func rule(_ id: String = "r1", lat: Double = 25.033, trigger: String = "leave", days: [Int] = Array(0...6), start: Int? = nil, end: Int? = nil) -> PlaceRule {
        PlaceRule(id: id, lat: lat, lng: 121.5654, radius: 300, trigger: trigger, days: days, start: start, end: end, notificationId: 1 << 30, tag: "reminder:\(id):\(trigger)", title: "防遺漏提醒", body: "離開公司：請確認 錢包")
    }

    /// 2026-12-22 是星期二
    private func at(_ hour: Int, _ minute: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: 12, day: 22, hour: hour, minute: minute))!
    }

    func testDaysAndHours() {
        XCTAssertTrue(rule().isActive(at: at(3), calendar: calendar))
        XCTAssertTrue(rule(days: [2]).isActive(at: at(3), calendar: calendar))
        XCTAssertFalse(rule(days: [0, 6]).isActive(at: at(3), calendar: calendar))
        XCTAssertTrue(rule(start: 480, end: 1080).isActive(at: at(18), calendar: calendar))
        XCTAssertFalse(rule(start: 480, end: 1080).isActive(at: at(18, 1), calendar: calendar))
        XCTAssertFalse(rule(start: 480).isActive(at: at(7, 59), calendar: calendar))
        XCTAssertTrue(rule(end: 480).isActive(at: at(8), calendar: calendar))
        // 跨午夜 22:00–06:00
        XCTAssertTrue(rule(start: 1320, end: 360).isActive(at: at(23), calendar: calendar))
        XCTAssertTrue(rule(start: 1320, end: 360).isActive(at: at(5), calendar: calendar))
        XCTAssertFalse(rule(start: 1320, end: 360).isActive(at: at(12), calendar: calendar))
    }

    func testOnlyMatchingRulesOutsideCooldownAreDue() {
        let rules = [rule("a"), rule("b", trigger: "arrive"), rule("c", lat: 24), rule("d")]
        let now = at(9)
        let alerts = ["d": PlaceAlert(at: now.addingTimeInterval(-60), kind: "leave", shown: true)]
        let due = PlaceMonitor.due(rules, regionId: rules[0].regionId, kind: "leave", alerts: alerts, now: now, calendar: calendar)
        XCTAssertEqual(due.map(\.id), ["a"])
        let later = PlaceMonitor.due(rules, regionId: rules[0].regionId, kind: "leave", alerts: alerts, now: now.addingTimeInterval(600), calendar: calendar)
        XCTAssertEqual(later.map(\.id), ["a", "d"])
    }

    func testRegionsAreSharedAndCapped() {
        XCTAssertEqual(PlaceMonitor.regions(for: [rule("a"), rule("b", trigger: "arrive")]).count, 1)
        XCTAssertEqual(PlaceMonitor.regions(for: (0..<30).map { rule("\($0)", lat: Double($0)) }).count, 20)
    }

    func testDecodesRulesFromWeb() throws {
        // 跟 src/native/places.test.ts 的格式一致
        let json = #"[{"id":"r1","lat":25.033,"lng":121.5654,"radius":300,"trigger":"leave","days":[1,2],"start":480,"notificationId":5,"tag":"reminder:r1:leave","title":"防遺漏提醒","body":"離開公司：請確認 錢包"}]"#
        let rules = try JSONDecoder().decode([PlaceRule].self, from: Data(json.utf8))
        XCTAssertEqual(rules.first?.start, 480)
        XCTAssertNil(rules.first?.end)
        XCTAssertEqual(PlaceMonitor.request(for: rules[0]).identifier, "5")
    }
}
