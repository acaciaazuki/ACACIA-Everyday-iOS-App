import Capacitor
import UIKit

/// App 的主畫面：載入網頁內容，並接上只能在原生端做的事
/// 1. WebView 底色跟著系統深淺色，載入前不閃白
/// 2. 通知動作（NotificationGate）
/// 3. 「App 關著也能在到達、離開地點時提醒」（PlaceMonitor）
class AcaciaViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        let background = UIColor(named: "LaunchBackground")
        view.backgroundColor = background
        webView?.backgroundColor = background
        webView?.scrollView.backgroundColor = background
        webView?.isOpaque = false

        guard let bridge else { return }
        bridge.registerPluginInstance(BackgroundPlacesPlugin())
        NotificationGate.shared.connect(bridge.notificationRouter)
    }
}
