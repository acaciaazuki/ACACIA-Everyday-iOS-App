import { setFileSaver } from '../adapters/downloadJson'
import { setLocationAdapter } from '../adapters/geofence'
import { setNotifyAdapter } from '../adapters/notify'
import { whenConsented } from '../store/useConsentStore'
import { startHaptics } from './haptics'
import { nativeLocation } from './location'
import { nativeNotify, refreshNotifyState, startEventNotifications } from './notifications'
import { startBackgroundPlaces } from './places'
import { shareFile } from './share'
import { startStatusBar } from './statusBar'
import { applyNativeTexts } from './texts'

/** 讀取通知權限最多等多久（毫秒）：原生端沒有回應時照樣顯示畫面 */
const READY_TIMEOUT_MS = 1500

/**
 * iOS App 啟動時呼叫一次（main.tsx，只在 App 裡動態載入）：把網頁版的轉接層換成 iOS 原生功能。
 * 畫面與資料邏輯跟網頁版共用，原生相關的程式都集中在 src/native/。
 */
export async function startNative() {
  applyNativeTexts()
  setNotifyAdapter(nativeNotify)
  setLocationAdapter(nativeLocation)
  setFileSaver((text, name) => void shareFile(text, name))
  startStatusBar()
  // 同意使用條款之前不排任何通知，也不監測地點
  whenConsented(() => {
    startHaptics()
    startEventNotifications()
    startBackgroundPlaces()
  })
  await Promise.race([refreshNotifyState(), new Promise((r) => setTimeout(r, READY_TIMEOUT_MS))])
}
