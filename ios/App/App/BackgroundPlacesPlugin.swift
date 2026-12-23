import Capacitor

/// 讓網頁端（src/native/places.ts）使用 PlaceMonitor
@objc(BackgroundPlacesPlugin)
class BackgroundPlacesPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "BackgroundPlacesPlugin"
    let jsName = "BackgroundPlaces"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAlways", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "claim", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeAlerts", returnType: CAPPluginReturnPromise)
    ]

    override func load() {
        PlaceMonitor.shared.onStateChange = { [weak self] in
            self?.notifyListeners("stateChange", data: ["on": PlaceMonitor.shared.isOn])
        }
    }

    @objc func sync(_ call: CAPPluginCall) {
        guard let json = call.getString("rules"), let rules = try? JSONDecoder().decode([PlaceRule].self, from: Data(json.utf8)) else {
            call.reject("提醒規則格式錯誤")
            return
        }
        DispatchQueue.main.async {
            PlaceMonitor.shared.sync(rules)
            call.resolve()
        }
    }

    @objc func getState(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["on": PlaceMonitor.shared.isOn]) }
    }

    @objc func requestAlways(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            PlaceMonitor.shared.requestAlways()
            call.resolve()
        }
    }

    @objc func claim(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let kind = call.getString("kind") else {
            call.reject("缺少提醒編號")
            return
        }
        DispatchQueue.main.async { call.resolve(["fresh": PlaceMonitor.shared.claim(id, kind: kind)]) }
    }

    @objc func takeAlerts(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["alerts": PlaceMonitor.shared.takeAlerts().map { ["id": $0.id, "kind": $0.kind] }])
        }
    }
}
